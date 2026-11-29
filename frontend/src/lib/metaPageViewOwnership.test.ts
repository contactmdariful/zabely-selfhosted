import {beforeEach,describe,expect,it,vi} from 'vitest';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
const state=vi.hoisted(()=>({invoke:vi.fn(async(..._args:unknown[])=>({data:{},error:null}))}));
vi.mock('@/integrations/supabase/client',()=>({supabase:{functions:{invoke:state.invoke}}}));
vi.mock('./metaConsent',()=>({advertisingAllowed:async()=>true,matchingChoice:()=>true,currentMetaSession:()=>null,configureMetaConsent:vi.fn(),observeMetaConsent:()=>()=>{},syncMetaConsent:vi.fn()}));
vi.mock('./metaPolicy',async load=>({...await load<typeof import('./metaPolicy')>(),productionUrl:()=> 'https://zabely.com/order-success'}));
vi.mock('./metaPixelLoader',()=>({scheduleMetaPixelLoad:()=>()=>{}}));
const script=readFileSync('index.html','utf8').split('/* Early Meta Pixel:')[1]?.split('</script>')[0];
if(!script)throw new Error('Early Pixel loader absent');
const earlyScript='/* Early Meta Pixel:'+script;
type Early={fired:boolean;claimed:boolean;pageViewId:string;path:string;pixel:string};
function early(){
 let finish:((value:Response)=>void)|undefined;
 const fakeDocument={cookie:'',createElement:()=>({dataset:{}}),getElementsByTagName:()=>[{parentNode:{insertBefore:()=>{}}}]};
 const scope:Record<string,unknown>={window,document:fakeDocument,location:{hostname:'zabely.com',protocol:'https:',pathname:location.pathname,search:'?fbclid=test123'},navigator:{},localStorage,crypto,URLSearchParams,Date,Math,fetch:()=>new Promise<Response>(resolve=>{finish=resolve;})};
 // fbq is a window alias in a real browser, while this VM has its own globals.
 Object.defineProperty(scope,'fbq',{get:()=>window.fbq});
 runInNewContext(earlyScript,scope);
 const e=(window as unknown as {__zbMetaEarly:Early}).__zbMetaEarly;
 const release=async()=>{finish?.(new Response('h=zabely.com\nloc=BD\n'));await Promise.resolve();await Promise.resolve();await Promise.resolve();};
 return {e,release};
}
beforeEach(()=>{vi.resetModules();localStorage.clear();sessionStorage.clear();state.invoke.mockClear();Reflect.deleteProperty(window,'__zbMetaEarly');Reflect.deleteProperty(window,'fbq');Reflect.deleteProperty(window,'_fbq');});
async function setup(){const p=await import('./metaPixel');p.setMetaConfig({pixel_id:'1683882529414931',browser_pixel_enabled:true,server_capi_enabled:true,debug_enabled:false});return p;}
describe('one browser/server PageView pair per navigation',()=>{
 it('claims a pending early loader before the router sends, preventing a late duplicate',async()=>{
  const {e,release}=early();const p=await setup();p.trackNavigation('success-1');p.trackNavigation('success-1');expect(e.claimed).toBe(true);
  await vi.waitFor(()=>expect(state.invoke).toHaveBeenCalledTimes(1));await release();
  expect(e.fired).toBe(false);
  const browser=window.fbq.queue.filter(call=>call[1]==='PageView');expect(browser).toHaveLength(1);
  const body=(state.invoke.mock.calls[0]?.[1] as {body:Record<string,unknown>}).body;
  expect(body.event_id).toBe((browser[0][3] as {eventID:string}).eventID);expect(body.event_source_url).toBe('https://zabely.com/order-success');
 });
 it('adopts an already-fired early event and sends only its same-ID server partner',async()=>{
  const {e,release}=early();await release();await vi.waitFor(()=>expect(e.fired).toBe(true));
  const p=await setup();p.trackNavigation('early-1');p.trackNavigation('early-1');await vi.waitFor(()=>expect(state.invoke).toHaveBeenCalledTimes(1));
  expect(window.fbq.queue.filter(call=>call[1]==='PageView')).toHaveLength(1);
  expect((state.invoke.mock.calls[0]?.[1] as {body:Record<string,unknown>}).body.event_id).toBe(e.pageViewId);
 });
 it.each(['ViewContent','InitiateCheckout','CheckoutFormComplete'])('keeps %s event names, IDs and stable identifiers on both copies',async name=>{
  const p=await setup();await p.trackMetaEvent(name,{}, {eventId:'complete_synthetic',customer:{name:'Mary Jane Smith',phone:'01712345678',address:'Cumilla'}});
  const body=(state.invoke.mock.calls[0]?.[1] as {body:Record<string,unknown>;}).body;
  expect(body).toMatchObject({event_name:name,event_id:'complete_synthetic',user_data:{ph:'8801712345678',ct:'cumilla',external_id:expect.any(String),fbp:expect.any(String)}});
  expect(window.fbq.queue.find(call=>call[1]===name)?.[3]).toEqual({eventID:'complete_synthetic'});
  const init=window.fbq.queue.find(call=>call[0]==='init'&&(call[2] as Record<string,unknown>).ph==='8801712345678');
  expect((init?.[2] as Record<string,unknown>).external_id).toBe((body.user_data as Record<string,unknown>).external_id);
  expect(Math.abs(Date.now()/1000-Number(body.event_time))).toBeLessThan(3);
 });
});