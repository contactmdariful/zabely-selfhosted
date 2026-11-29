import { useState } from 'react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useNewsletterSubscribers, useDeleteNewsletterSubscriber } from '@/hooks/useFooterSettings';
import { exportToCsv } from '@/lib/exportCsv';
import { toast } from 'sonner';
import { Download, Trash2, Mail } from 'lucide-react';
import { format } from '@/lib/bdDate';

const NewsletterSubscribersTab = () => {
  const { data: subscribers, isLoading } = useNewsletterSubscribers();
  const deleteSub = useDeleteNewsletterSubscriber();

  const handleDelete = async (id: string) => {
    try {
      await deleteSub.mutateAsync(id);
      toast.success('Subscriber removed');
    } catch {
      toast.error('Failed to remove subscriber');
    }
  };

  const handleExport = () => {
    if (!subscribers?.length) {
      toast.error('No subscribers to export');
      return;
    }
    exportToCsv('newsletter-subscribers', subscribers, [
      { key: 'email', label: 'Email' },
      { key: 'subscribed_at', label: 'Subscribed At' },
    ]);
    toast.success('CSV exported');
  };

  if (isLoading) {
    return <Skeleton className="h-96 w-full" />;
  }

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div>
            <CardTitle className="flex items-center gap-2">
              <Mail className="h-5 w-5" />
              Newsletter Subscribers
              <Badge variant="secondary">{subscribers?.length || 0}</Badge>
            </CardTitle>
            <CardDescription>Manage newsletter email subscribers</CardDescription>
          </div>
          <Button variant="outline" size="sm" onClick={handleExport} disabled={!subscribers?.length}>
            <Download className="h-4 w-4 mr-2" />
            Export CSV
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {!subscribers?.length ? (
          <p className="text-muted-foreground text-center py-8">No subscribers yet.</p>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Email</TableHead>
                <TableHead>Subscribed At</TableHead>
                <TableHead className="w-16">Action</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {subscribers.map((sub) => (
                <TableRow key={sub.id}>
                  <TableCell className="font-medium">{sub.email}</TableCell>
                  <TableCell>{format(new Date(sub.subscribed_at), 'dd MMM yyyy, hh:mm a')}</TableCell>
                  <TableCell>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(sub.id)}
                      disabled={deleteSub.isPending}
                    >
                      <Trash2 className="h-4 w-4 text-destructive" />
                    </Button>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
};

export default NewsletterSubscribersTab;
