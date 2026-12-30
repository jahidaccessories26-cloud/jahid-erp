// @ts-nocheck
"use client";
import { useState, useEffect, useRef } from "react";
import { db } from "../../lib/firebase";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { useRouter } from "next/navigation";
import { Store, Package, Wallet, ArrowRight, Users, Box, ShoppingCart, TrendingUp, Factory } from "lucide-react";

const CACHE_KEY = "homeCacheV1";
const money = (n: any) => "৳" + (Math.round(Number(n || 0) * 100) / 100).toLocaleString("en-IN");

const dayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
};

// Grey pulse box until the number loads
function Num({ value, className = "" }: { value: any; className?: string }) {
  if (value === undefined || value === null) {
    return <span className="inline-block w-20 h-5 bg-gray-200 rounded animate-pulse align-middle" />;
  }
  return <span className={className}>{money(value)}</span>;
}

function SkeletonCard() {
  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden animate-pulse">
      <div className="bg-gray-200 h-20" />
      <div className="p-4 space-y-3">
        <div className="bg-gray-100 h-14 rounded-xl" />
        <div className="bg-gray-100 h-10 rounded-xl" />
      </div>
    </div>
  );
}

export default function HomePage() {
  const router = useRouter();
  const [shops, setShops] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [shopInv, setShopInv] = useState<any[]>([]);
  const [todayStatements, setTodayStatements] = useState<any[]>([]);
  const [todayParty, setTodayParty] = useState<any[]>([]);
  const [allParty, setAllParty] = useState<any[]>([]);
  const [samples, setSamples] = useState<any[]>([]);
  const [debtDocs, setDebtDocs] = useState<any[]>([]);
  const [fresh, setFresh] = useState(false);
  const [cache, setCache] = useState<any>(null);
  const ready = useRef<any>({});

  useEffect(() => {
    // Show last seen values instantly
    try {
      const c = JSON.parse(localStorage.getItem(CACHE_KEY) || "null");
      if (c) setCache(c);
    } catch (e) {}

    const start = new Date();
    start.setHours(0, 0, 0, 0);
    const startIso = start.toISOString();

    const mark = (k: string) => {
      ready.current[k] = true;
      if (Object.keys(ready.current).length >= 5) setFresh(true);
    };

    const subs = [
      onSnapshot(query(collection(db, "shops")), s => { setShops(s.docs.map(d => ({ id: d.id, ...d.data() }))); mark("shops"); }),
      onSnapshot(query(collection(db, "products")), s => { setProducts(s.docs.map(d => ({ id: d.id, ...d.data() }))); mark("products"); }),
      onSnapshot(query(collection(db, "shop_inventories")), s => { setShopInv(s.docs.map(d => ({ id: d.id, ...d.data() }))); mark("inv"); }),
      onSnapshot(query(collection(db, "shop_statements"), where("date", ">=", startIso)), s => { setTodayStatements(s.docs.map(d => ({ id: d.id, ...d.data() }))); mark("stm"); }),
      onSnapshot(query(collection(db, "buyer_orders"), where("date", ">=", startIso)), s => { setTodayParty(s.docs.map(d => ({ id: d.id, ...d.data() }))); mark("party"); }),
      onSnapshot(query(collection(db, "buyer_orders")), s => setAllParty(s.docs.map(d => d.data()))),
      onSnapshot(query(collection(db, "samples")), s => setSamples(s.docs.map(d => d.data()))),
      onSnapshot(query(collection(db, "shop_statements"), where("type", "in", ["Creditor", "DebtAdd", "PaidOut"])), s => setDebtDocs(s.docs.map(d => ({ id: d.id, ...d.data() })))),
    ];
    return () => subs.forEach(u => u());
  }, []);

  // ---------- Calculations ----------
  const live: any = { warehouse: { value: 0, count: 0 }, shops: {} };
  products.forEach(p => (p.variations || []).forEach((v: any) => {
    live.warehouse.value += Number(v.stock || 0) * Number(v.costPrice || 0);
    live.warehouse.count += 1;
  }));
  shops.forEach(s => { live.shops[s.name] = { sales: 0, party: 0, stock: 0, expense: 0 }; });
  shopInv.forEach(i => { const r = live.shops[i.shop]; if (r) r.stock += Number(i.stock || 0) * Number(i.costPrice || 0); });
  todayStatements.forEach(s => { const r = live.shops[s.shop]; if (!r) return; if (s.type === "Sale") r.sales += Number(s.amount || 0); if (s.type === "Expense") r.expense += Number(s.amount || 0); });
  todayParty.forEach(t => { const r = live.shops[t.shop]; if (r && t.type === "Delivery") r.party += Number(t.amount || 0); });

  // Cache fresh data on the phone for a fast next load
  useEffect(() => {
    if (!fresh) return;
    try {
      localStorage.setItem(CACHE_KEY, JSON.stringify({ day: dayKey(), shops: shops.map(s => ({ id: s.id, name: s.name })), summary: live }));
    } catch (e) {}
  }, [fresh, shops, products, shopInv, todayStatements, todayParty]);

  const sameDay = cache?.day === dayKey();
  const shopList = shops.length > 0 ? shops : (cache?.shops || []);
  const src = fresh ? live : cache?.summary;
  const wh = src?.warehouse;
  const shopStat = (name: string) => {
    const r = src?.shops?.[name];
    if (!r) return {};
    // Do not show a previous day's sales on a new day
    return fresh || sameDay ? r : { stock: r.stock };
  };

  // Party due: always separate per shop, never combined
  const partyDueByShop = (name: string) =>
    allParty.filter(t => t.shop === name && t.type === "Delivery").reduce((a, t) => a + Number(t.amount || 0), 0)
    - allParty.filter(t => t.shop === name && t.type === "Payment").reduce((a, t) => a + Number(t.amount || 0), 0);
  const partyDueNoShop =
    allParty.filter(t => !t.shop && t.type === "Delivery").reduce((a, t) => a + Number(t.amount || 0), 0)
    - allParty.filter(t => !t.shop && t.type === "Payment").reduce((a, t) => a + Number(t.amount || 0), 0);
  // Loan / payable: per shop (creditor.shop), old entries without shop shown separately
  const creditors = debtDocs.filter(d => d.type === "Creditor");
  const creditorBalance = (c: any) =>
    debtDocs.filter(d => d.type === "DebtAdd" && d.creditorId === c.id).reduce((a, d) => a + Number(d.amount || 0), 0)
    - debtDocs.filter(d => d.type === "PaidOut" && d.creditorId === c.id).reduce((a, d) => a + Number(d.amount || 0), 0);
  const loanByShop = (name: string) => creditors.filter(c => c.forShop === name).reduce((a, c) => a + creditorBalance(c), 0);
  const loanNoShop = creditors.filter(c => !c.forShop).reduce((a, c) => a + creditorBalance(c), 0);
  const sampleRunning = samples.filter(x => !["Approved", "Rejected"].includes(x.currentStatus)).length;
  const sampleByShop = (name: string) => samples.filter(x => x.shop === name && !["Approved", "Rejected"].includes(x.currentStatus)).length;

  let dateLabel = "";
  try { dateLabel = new Date().toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" }); } catch (e) {}

  return (
    <div className="max-w-5xl mx-auto p-4 pb-10">
      <div className="mb-5">
        <p className="text-sm text-gray-500">{dateLabel}</p>
        <h1 className="text-2xl font-bold text-brand-navy">স্বাগতম, Jahid / Welcome</h1>
        {!fresh && (
          <p className="text-xs text-gray-400 mt-1 flex items-center gap-1">
            <span className="inline-block w-2 h-2 bg-yellow-400 rounded-full animate-pulse"></span> আপডেট হচ্ছে… / Updating...
          </p>
        )}
      </div>

      {/* Owner: daily report and purchase */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-5">
        <div onClick={() => router.push("/daily-report")} className="bg-brand-navy text-white p-4 rounded-2xl shadow-sm cursor-pointer hover:opacity-90 transition flex items-center gap-3">
          <div className="bg-white/15 p-3 rounded-xl"><Wallet size={24} /></div>
          <div className="flex-1">
            <h2 className="font-bold text-lg leading-tight">দৈনিক হিসাব / Daily Report</h2>
            <p className="text-xs text-white/70">লাভ-লস, স্টকের দাম, পার্টি বাকি, আমার দেনা</p>
          </div>
          <ArrowRight size={20} className="text-white/70" />
        </div>
        <div onClick={() => router.push("/purchase")} className="bg-emerald-700 text-white p-4 rounded-2xl shadow-sm cursor-pointer hover:opacity-90 transition flex items-center gap-3">
          <div className="bg-white/15 p-3 rounded-xl"><Factory size={24} /></div>
          <div className="flex-1">
            <h2 className="font-bold text-lg leading-tight">মাল কেনা / Purchase</h2>
            <p className="text-xs text-white/70">লোকাল কেনা, factory অর্ডার, মাল পাওয়া</p>
          </div>
          <ArrowRight size={20} className="text-white/70" />
        </div>
      </div>

      {/* Big easy buttons: tap and work */}
      <div className="grid grid-cols-2 gap-3 mb-5">
        <button onClick={() => router.push("/sales")} className="bg-green-600 text-white rounded-2xl py-5 text-xl font-bold flex flex-col items-center gap-1 shadow-sm">
          <ShoppingCart size={30} /> প্রোডাক্ট বিক্রি / Sell
        </button>
        <button onClick={() => router.push("/buyer-statement")} className="bg-blue-700 text-white rounded-2xl py-5 text-xl font-bold flex flex-col items-center gap-1 shadow-sm">
          <Users size={30} /> পার্টি / Party
        </button>
        <button onClick={() => router.push("/samples")} className="bg-white border-2 border-brand-navy text-brand-navy rounded-2xl py-4 text-lg font-bold flex flex-col items-center gap-1">
          <Box size={26} /> স্যাম্পল / Samples ({sampleRunning} চলমান)
        </button>
        <button onClick={() => router.push("/warehouse")} className="bg-white border-2 border-[#C9A227] text-brand-navy rounded-2xl py-4 text-lg font-bold flex flex-col items-center gap-1">
          <Package size={26} /> ওয়্যারহাউস স্টক / Warehouse
          <span className="text-base"><Num value={wh?.value} /></span>
        </button>
      </div>

      <h2 className="text-xl font-bold text-brand-navy mb-1">দোকানের হিসাব — আলাদা / Shop Accounts</h2>
      <p className="text-base text-gray-500 mb-3">মিরপুর ও সদরঘাটের টাকা কখনো মেশে না। দোকানে চাপ দিলে খুলবে।</p>
      {(partyDueNoShop !== 0 || loanNoShop !== 0) && (
        <div className="bg-yellow-50 border border-yellow-300 rounded-2xl p-4 mb-4 text-base">
          <p className="font-bold text-yellow-800">পুরনো হিসাব — দোকান বসানো হয়নি</p>
          {partyDueNoShop !== 0 && <p>পার্টি বাকি (দোকান বসানো নেই): <b>{money(partyDueNoShop)}</b></p>}
          {loanNoShop !== 0 && <p>লোন / দেনা (দোকান বসানো নেই): <b>{money(loanNoShop)}</b> — open Daily Report and edit the name to set the shop.</p>}
        </div>
      )}

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Warehouse card */}
        <div onClick={() => router.push("/shop-dashboard?shop=Warehouse")} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden cursor-pointer hover:shadow-md transition">
          <div className="bg-brand-navy text-white p-4 flex items-center gap-3">
            <div className="bg-white/15 p-3 rounded-xl"><Package size={24} /></div>
            <div>
              <h2 className="font-bold text-lg leading-tight">ওয়্যারহাউস / Warehouse</h2>
              <p className="text-xs text-white/70">প্রধান দোকান / Main Store</p>
            </div>
          </div>
          <div className="p-4 space-y-3">
            <div className="bg-gray-50 rounded-xl p-3">
              <p className="text-xs text-gray-500">মোট স্টকের দাম / Total Stock Value</p>
              <p className="text-xl font-bold text-brand-navy"><Num value={wh?.value} /></p>
            </div>
            <div className="flex justify-between items-center text-sm px-1">
              <span className="text-gray-500">Items (with size/colour)</span>
              <b className="text-brand-navy">{wh ? wh.count : "…"}</b>
            </div>
          </div>
          <div className="border-t px-4 py-2 text-sm font-bold text-brand-navy flex justify-between items-center">খুলুন / Open <ArrowRight size={16} /></div>
        </div>

        {/* Skeleton cards while loading */}
        {shopList.length === 0 && !fresh && (<><SkeletonCard /><SkeletonCard /></>)}

        {/* Shop cards */}
        {shopList.map((shop: any) => {
          const st: any = shopStat(shop.name);
          return (
            <div key={shop.id} onClick={() => router.push(`/shop-dashboard?shop=${shop.name}`)} className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden cursor-pointer hover:shadow-md transition">
              <div className="bg-gradient-to-br from-green-500 to-emerald-600 text-white p-4 flex items-center gap-3">
                <div className="bg-white/20 p-3 rounded-xl"><Store size={24} /></div>
                <div>
                  <h2 className="font-bold text-lg leading-tight">{shop.name}</h2>
                  <p className="text-xs text-white/80">দোকান / Shop</p>
                </div>
              </div>
              <div className="p-4 space-y-3">
                <div className="grid grid-cols-2 gap-2">
                  <div className="bg-green-50 rounded-xl p-3">
                    <p className="text-sm text-gray-600">Today's Local Sale</p>
                    <p className="font-bold text-green-700"><Num value={st.sales} /></p>
                  </div>
                  <div className="bg-blue-50 rounded-xl p-3">
                    <p className="text-sm text-gray-600">Today's Party Bill</p>
                    <p className="font-bold text-blue-700"><Num value={st.party} /></p>
                  </div>
                </div>
                <div className="bg-gray-50 rounded-xl p-3 flex justify-between items-center">
                  <span className="text-sm text-gray-600">স্টকের দাম / Stock Value</span>
                  <b className="text-brand-navy text-lg"><Num value={st.stock} /></b>
                </div>
                <div className="bg-red-50 rounded-xl p-3 flex justify-between items-center">
                  <span className="text-sm text-gray-600">পার্টি বাকি (এই দোকান) / Party Due</span>
                  <b className="text-red-600 text-lg">{money(partyDueByShop(shop.name))}</b>
                </div>
                <div className="bg-orange-50 rounded-xl p-3 flex justify-between items-center">
                  <span className="text-sm text-gray-600">লোন / দেনা (এই দোকান) / Loan</span>
                  <b className="text-orange-700 text-lg">{money(loanByShop(shop.name))}</b>
                </div>
                <div className="bg-gray-50 rounded-xl p-3 flex justify-between items-center">
                  <span className="text-sm text-gray-600">Today's Expense</span>
                  <b className="text-brand-navy text-lg"><Num value={st.expense} /></b>
                </div>
                <div className="flex justify-between items-center text-sm px-1">
                  <span className="text-gray-500 flex items-center gap-1"><Box size={14} /> Running Samples</span>
                  <b className="text-brand-navy">{sampleByShop(shop.name)}</b>
                </div>
              </div>
              <div className="border-t px-4 py-2 text-sm font-bold text-green-700 flex justify-between items-center">খুলুন / Open <ArrowRight size={16} /></div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
