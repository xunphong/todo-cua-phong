/* Config & global state - MUST load first before other JS files */

const KEY='phong-work-v6';
const COLORS={'Edit Video':'#98C96E','Design':'#CDDF82','Đăng Bài':'#EF7F7A','Feedback':'#32463B'};
const SUPABASE_URL='https://ojjzdhkdmvgegdvlvmrm.supabase.co';
const SUPABASE_KEY='sb_publishable_JoCupAY95g3R_SylOnu2JA_h0405dY_';

const db=supabase.createClient(SUPABASE_URL,SUPABASE_KEY);

let TODAY=iso(new Date());

let tasks=[],brands=[];
let mode='today',filter='',monthFilter='',reportMonth=iso(new Date()).slice(0,7),monthMenuYear=new Date().getFullYear();
let selectedCat='Edit Video',selectedPriority='normal',selectedDate=TODAY,calendarCursor=new Date(),editingId=null,chart,brandChart,postingChart;
let PLATFORM_OPTIONS=['FB/IG','Pinterest','YouTube','TikTok'];let selectedPlatforms=[];