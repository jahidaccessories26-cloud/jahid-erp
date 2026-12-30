// @ts-nocheck
"use client";
import { useState, useEffect, Suspense } from "react";
import { db } from "../../lib/firebase";
import { collection, onSnapshot, query, where } from "firebase/firestore";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, ShoppingCart, Users, Package, Wallet, PlusCircle, Factory } from "lucide-react";

// Today's date (phone local time)
const localDate = (iso: string) => {
  const d = new Date(iso);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
};

function ShopDashboardContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const shopName = searchParams.get("shop") || "";

  const [shopInventories, setShopInventories] = useState<any[]>([]);
  const [shopStatements, setShopStatements] = useState<any[]>([]);
  const [partyDocs, setPartyDocs] = useState<any[]>([]);
  const [debtDocs, setDebtDocs] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);

  useEffect(() => {
    if (!shopName) return;

    // Save shop name to local storage
    if (typeof window !== "undefined") {
      localStorage.setItem("activeShop", shopName);
    }

    const unsubInv = onSnapshot(query(collection(db, "shop_inventories")), (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setShopInventories(data.filter(item => item.shop === shopName));
    });

    const unsubStatements = onSnapshot(query(collection(db, "shop_statements"), where("shop", "==", shopName)), (snapshot) => {
      setShopStatements(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const unsubParty = onSnapshot(query(collection(db, "buyer_orders"), where("shop", "==", shopName)), (snapshot) => {
      setPartyDocs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    const unsubDebt = onSnapshot(query(collection(db, "shop_statements"), where("type", "in", ["Creditor", "DebtAdd", "PaidOut"])), (snapshot) => {
      setDebtDocs(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    const unsubProducts = onSnapshot(query(collection(db, "products")), (snapshot) => {
      setProducts(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    return () => { unsubInv(); unsubStatements(); unsubParty(); unsubDebt(); unsubProducts(); };
  }, [shopName]);

  const todayStr = localDate(new Date().toISOString());
  const isToday = (s: any) => s.date && localDate(s.date) === todayStr;
  const sumType = (list: any[], types: string[]) => list.filter(s => isToday(s) && types.includes(s.type)).reduce((sum, s) => sum + Number(s.amount || 0), 0);

  const r2 = (n: number) => Math.round(n * 100) / 100;
  const money = (n: number) => "৳" + r2(n).toLocaleString("en-IN");
  const todayLabel = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" });
  const todaySales = sumType(shopStatements, ["Sale"]);
  const partyReceived = sumType(partyDocs, ["Payment"]);
  const todayExpense = sumType(shopStatements, ["Expense"]);
  const todayPaidOut = sumType(shopStatements, ["PaidOut", "Transfer", "Purchase"]);
  const netCash = todaySales + partyReceived - (todayExpense + todayPaidOut);

  // ---------- Today's profit/loss ----------
  const invCost: any = {};
  shopInventories.forEach(i => { invCost[i.id] = Number(i.costPrice || 0); });
  const unitCost = (t: any) => {
    if (t.costPrice !== undefined && t.costPrice !== null) return Number(t.costPrice);
    if (t.productId && invCost[t.productId] !== undefined) return invCost[t.productId];
    return null;
  };
  let unknownCost = 0;
  const costOf = (list: any[]) => list.reduce((s, t) => {
    const c = unitCost(t);
    if (c === null) { unknownCost++; return s; }
    return s + c * Number(t.qty || 0);
  }, 0);
  const todayPartyBill = sumType(partyDocs, ["Delivery"]);
  const todayCogs = costOf(shopStatements.filter(s => isToday(s) && s.type === "Sale")) + costOf(partyDocs.filter(s => isToday(s) && s.type === "Delivery"));
  const todayProfit = todaySales + todayPartyBill - todayCogs - todayExpense;

  let totalStockValue = 0;
  if (shopName === "Warehouse") {
    products.forEach(pr => (pr.variations || []).forEach((v: any) => { totalStockValue += (Number(v.stock) || 0) * (Number(v.costPrice) || 0); }));
  } else {
    shopInventories.forEach(item => { totalStockValue += (Number(item.stock) || 0) * (Number(item.costPrice) || 0); });
  }

  // Due, two clear sides, only this place
  const partyOwesMe = partyDocs.filter(t => t.type === "Delivery").reduce((a, t) => a + Number(t.amount || 0), 0)
    - partyDocs.filter(t => t.type === "Payment").reduce((a, t) => a + Number(t.amount || 0), 0);
  const creditorById: any = {};
  debtDocs.filter(d => d.type === "Creditor").forEach(c => { creditorById[c.id] = c; });
  const entryShop = (d: any) => d.forShop || creditorById[d.creditorId]?.forShop || (d.type === "PaidOut" ? d.shop : "Warehouse") || "Warehouse";
  const iOweParty = debtDocs.filter(d => d.type === "DebtAdd" && entryShop(d) === shopName).reduce((a, d) => a + Number(d.amount || 0), 0)
    - debtDocs.filter(d => d.type === "PaidOut" && d.creditorId && entryShop(d) === shopName).reduce((a, d) => a + Number(d.amount || 0), 0);

  return (
    <div className="max-w-2xl mx-auto pb-10 px-2 md:px-0">
      <div className="flex items-center gap-3 mb-4">
        <button onClick={() => router.push("/admin")} className="bg-gray-100 p-2 rounded-lg" aria-label="Back"><ArrowLeft size={20} /></button>
        <div>
          <h2 className="text-2xl md:text-3xl font-extrabold text-brand-navy leading-tight">{shopName}</h2>
          <p className="text-sm text-gray-500">Today&apos;s Account · {todayLabel}</p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 mb-3">
        <button onClick={() => router.push(`/sales?shop=${shopName}`)} className="big-btn bg-brand-navy">
          <PlusCircle size={26} /> লোকাল বিক্রি যোগ করুন / Add Local Sale
        </button>
        <button onClick={() => router.push(`/buyer-statement?shop=${shopName}`)} className="big-btn" style={{ background: "#C9A227", color: "#16224A" }}>
          <PlusCircle size={26} /> পার্টি বিক্রি যোগ করুন / Add Party Sale
        </button>
      </div>
      <button onClick={() => router.push(`/purchase?shop=${encodeURIComponent(shopName)}`)} className="w-full bg-green-600 text-white rounded-xl py-3.5 mb-4 font-bold flex items-center justify-center gap-2">
        <Factory size={20} /> পার্টির কাছ থেকে মাল নিন / Take Goods from Party
      </button>

      <div className="grid grid-cols-2 gap-3 mb-4">
        <div className="bg-green-50 border border-green-200 rounded-xl p-3">
          <p className="text-xs text-gray-600">পার্টি আমার কাছে পাবে / Party Owes Me</p>
          <p className="text-lg font-bold text-green-700">{money(partyOwesMe)}</p>
          <p className="text-[11px] text-gray-500">বাকি বিক্রির টাকা ({shopName})</p>
        </div>
        <div className="bg-red-50 border border-red-200 rounded-xl p-3">
          <p className="text-xs text-gray-600">আমি পার্টির কাছে দেনা / I Owe Party</p>
          <p className="text-lg font-bold text-red-600">{money(iOweParty)}</p>
          <button onClick={() => router.push("/daily-report")} className="text-[11px] font-bold text-brand-navy underline">টাকা পরিশোধ করুন / Pay Now</button>
        </div>
      </div>

      <div className="ledger mb-3">
        <div className="ledger-head"><span>Today&apos;s Account</span><span className="text-sm font-semibold text-white/70">{todayLabel}</span></div>
        <div className="ledger-row"><span>লোকাল বিক্রি / Local Sale</span><span className="amt plus">+ {money(todaySales)}</span></div>
        <div className="ledger-row"><span>পার্টির কাছ থেকে পাওয়া / Received</span><span className="amt plus">+ {money(partyReceived)}</span></div>
        <div className="ledger-row"><span>খরচ / Expense</span><span className="amt minus">− {money(todayExpense)}</span></div>
        <div className="ledger-row"><span>পেমেন্ট / Payment &amp; Transfer</span><span className="amt minus">− {money(todayPaidOut)}</span></div>
        <div className="ledger-row ledger-total"><span className="font-extrabold">আজকের নিট নগদ / Net Cash Today</span><span className="amt" style={netCash < 0 ? { color: "#dc2626" } : undefined}>{netCash < 0 ? "− " : ""}{money(Math.abs(netCash))}</span></div>
        <div className="ledger-row"><span>আজকের লাভ-লস / Profit/Loss Today</span><span className={`amt ${todayProfit >= 0 ? "plus" : "minus"}`}>{todayProfit < 0 ? "− " : ""}{money(Math.abs(todayProfit))}</span></div>
        <div className="ledger-row"><span>স্টকের দাম / Stock Value</span><span className="amt">{money(totalStockValue)}</span></div>
      </div>
      <p className="text-xs text-gray-500 mb-6 px-1">
        Profit/Loss: Sale {money(todaySales + todayPartyBill)} (Local {money(todaySales)} + Party Bill {money(todayPartyBill)}) − Cost {money(todayCogs)} − Expense {money(todayExpense)}
        {unknownCost > 0 && <span className="block text-yellow-700 mt-1">{unknownCost} sale(s) have no cost price, not counted.</span>}
      </p>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        <div onClick={() => router.push(`/sales?shop=${shopName}`)} className="bg-white p-4 rounded-xl border cursor-pointer flex flex-col items-center gap-2 hover:shadow-md"><ShoppingCart size={24} className="text-green-600"/> <span className="text-sm font-bold">বিক্রি / Sales</span></div>
        <div onClick={() => router.push(`/buyer-statement?shop=${shopName}`)} className="bg-white p-4 rounded-xl border cursor-pointer flex flex-col items-center gap-2 hover:shadow-md"><Users size={24} className="text-purple-600"/> <span className="text-sm font-bold">পার্টি / Party</span></div>
        <div onClick={() => router.push(`/shop-inventory?shop=${shopName}`)} className="bg-white p-4 rounded-xl border cursor-pointer flex flex-col items-center gap-2 hover:shadow-md"><Package size={24} className="text-blue-600"/> <span className="text-sm font-bold">স্টক / Stock</span></div>
        <div onClick={() => router.push(`/shop-statement?shop=${shopName}`)} className="bg-white p-4 rounded-xl border cursor-pointer flex flex-col items-center gap-2 hover:shadow-md"><Wallet size={24} className="text-orange-600"/> <span className="text-sm font-bold">দৈনিক হিসাব / Daily Account</span></div>
      </div>
    </div>
  );
}

// Wrapped in Suspense so the build does not fail
export default function ShopDashboardPage() {
  return (
    <Suspense fallback={<div className="text-center py-20 font-bold text-brand-navy">Loading Dashboard...</div>}>
      <ShopDashboardContent />
    </Suspense>
  );
}
