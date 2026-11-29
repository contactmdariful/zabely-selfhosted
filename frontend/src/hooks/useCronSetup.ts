import { supabase } from '@/integrations/supabase/client';

interface CronSetupResult {
  success: boolean;
  cronExpression: string;
  utcTime: string;
  bstTime: string;
  setupSql: string;
}

/**
 * Generates the SQL needed to set up a cron job for low stock notifications
 */
export const generateCronSetupSql = (hour: number, minute: number): CronSetupResult => {
  // Convert Bangladesh time (UTC+6) to UTC for cron
  let utcHour = hour - 6;
  if (utcHour < 0) utcHour += 24;
  
  const cronExpression = `${minute} ${utcHour} * * *`;
  const anonKey = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InNiYWNtbnZkYWZqdXBveGpianNqIiwicm9sZSI6ImFub24iLCJpYXQiOjE3Njk1MjcwOTUsImV4cCI6MjA4NTEwMzA5NX0.NeoK5AgaCQORGGgKCvwq_oRSvRNZffMliN3xBYcaVEg';
  
  const setupSql = `-- First, enable required extensions (if not already enabled)
-- Run these in the SQL Editor

-- Enable pg_cron extension
CREATE EXTENSION IF NOT EXISTS pg_cron;

-- Enable pg_net extension for HTTP calls
CREATE EXTENSION IF NOT EXISTS pg_net;

-- Remove existing job if it exists
SELECT cron.unschedule('low-stock-daily-alert');

-- Schedule the low stock notification job
-- This will run at ${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')} BST (${utcHour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')} UTC) daily
SELECT cron.schedule(
  'low-stock-daily-alert',
  '${cronExpression}',
  $$
  SELECT net.http_post(
    url := 'https://zouuffgvmiekphfuoqay.supabase.co/functions/v1/low-stock-notification',
    headers := '{"Content-Type": "application/json", "Authorization": "Bearer ${anonKey}"}'::jsonb,
    body := '{"source": "cron", "timestamp": "' || now()::text || '"}'::jsonb
  ) AS request_id;
  $$
);

-- Verify the job was created
SELECT * FROM cron.job WHERE jobname = 'low-stock-daily-alert';`;

  return {
    success: true,
    cronExpression,
    utcTime: `${utcHour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')} UTC`,
    bstTime: `${hour.toString().padStart(2, '0')}:${minute.toString().padStart(2, '0')} BST`,
    setupSql,
  };
};

/**
 * Hook to help with cron job setup for low stock notifications
 */
export const useCronSetup = () => {
  const setupCronJob = async (hour: number, minute: number) => {
    try {
      const { data, error } = await supabase.functions.invoke('low-stock-notification', {
        body: { action: 'setup-cron', hour, minute },
      });
      
      if (error) throw error;
      
      // Generate the SQL for manual setup
      const cronInfo = generateCronSetupSql(hour, minute);
      
      return {
        success: true,
        ...data,
        setupSql: cronInfo.setupSql,
      };
    } catch (error) {
      console.error('Error setting up cron:', error);
      
      // Still return the SQL for manual setup
      const cronInfo = generateCronSetupSql(hour, minute);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error',
        setupSql: cronInfo.setupSql,
      };
    }
  };

  return { setupCronJob, generateCronSetupSql };
};
