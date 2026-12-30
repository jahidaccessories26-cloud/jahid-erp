// @ts-nocheck
"use client";
import { useState, useEffect, Suspense } from "react";
import { db } from "../../lib/firebase";
import { addPdfFooter } from "../../lib/pdfFooter";
import { collection, onSnapshot, query, where, doc, updateDoc, deleteDoc, addDoc } from "firebase/firestore";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowLeft, Edit, Trash2, Share2 } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

// Expense Type ( , PDF- )
const CATEGORIES = { Rent: "Rent", Salary: "Salary", Utility: "Electricity/Gas/Water", Food: "Snacks/Food", Transport: "Transport", Other: "Other" };

const TYPE_INFO = {
  Expense: { label: "Expense", color: "text-red-600", bg: "bg-red-50" },
  PaidOut: { label: "Payment", color: "text-orange-600", bg: "bg-orange-50" },
  Transfer: { label: "Own Transfer", color: "text-purple-600", bg: "bg-purple-50" },
  Purchase: { label: "Purchase", color: "text-blue-600", bg: "bg-blue-50" },
};

const toDateInput = (iso: string) => {
  const d = new Date(iso);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
};
const todayStr = () => toDateInput(new Date().toISOString());
const dateToIso = (dateStr: string) => dateStr === todayStr() ? new Date().toISOString() : new Date(`${dateStr}T12:00:00`).toISOString();

const emptyForm = (type: string) => ({ id: "", type, category: "Other", title: "", note: "", amount: "", creditorId: "", date: todayStr(), origDate: "" });

function ShopStatementContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [shop, setShop] = useState(searchParams.get("shop") || "");

  const [statements, setStatements] = useState<any[]>([]);
  const [partyDocs, setPartyDocs] = useState<any[]>([]);
  const [shopInv, setShopInv] = useState<any[]>([]);

  const [mode, setMode] = useState("day");
  const [dayVal, setDayVal] = useState(todayStr());
  const [monthVal, setMonthVal] = useState(todayStr().slice(0, 7));

  const [showModal, setShowModal] = useState(false);
  const [isEdit, setIsEdit] = useState(false);
  const [form, setForm] = useState<any>(emptyForm("Expense"));
  const [creditors, setCreditors] = useState<any[]>([]);

  useEffect(() => {
    setDayVal(todayStr());
    setMonthVal(todayStr().slice(0, 7));
    if (!shop) setShop(localStorage.getItem("activeShop") || "");
  }, []);

  useEffect(() => {
    if (!shop) return;
    const u1 = onSnapshot(query(collection(db, "shop_statements"), where("shop", "==", shop)), (snap) => {
      setStatements(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    const u2 = onSnapshot(query(collection(db, "buyer_orders"), where("shop", "==", shop)), (snap) => {
      setPartyDocs(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    const u3 = onSnapshot(query(collection(db, "shop_inventories"), where("shop", "==", shop)), (snap) => {
      setShopInv(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    return () => { u1(); u2(); u3(); };
  }, [shop]);

  // (/), " " 
  useEffect(() => {
    const unsub = onSnapshot(query(collection(db, "shop_statements"), where("type", "==", "Creditor")), (snap) => {
      setCreditors(snap.docs.map(d => ({ id: d.id, ...d.data() })));
    });
    return () => unsub();
  }, []);

  // ---------- ----------
  const inPeriod = (iso: string) => {
    if (!iso) return false;
    const d = toDateInput(iso);
    return mode === "day" ? d === dayVal : d.slice(0, 7) === monthVal;
  };
  const sum = (list: any[]) => list.reduce((s, t) => s + Number(t.amount || 0), 0);
  const byType = (type: string) => statements.filter(s => s.type === type && inPeriod(s.date));

  const sales = byType("Sale");
  const expenses = byType("Expense");
  const paidOuts = byType("PaidOut");
  const transfers = byType("Transfer");
  const purchases = byType("Purchase");
  const partyPay = partyDocs.filter(t => t.type === "Payment" && inPeriod(t.date));
  const partyBill = partyDocs.filter(t => t.type === "Delivery" && inPeriod(t.date));

  const cashIn = sum(sales) + sum(partyPay);
  const cashOut = sum(expenses) + sum(paidOuts) + sum(transfers) + sum(purchases);
  const net = cashIn - cashOut;

  // ---------- - ----------
  const r2 = (n: number) => Math.round(n * 100) / 100;
  const invCost: any = {};
  shopInv.forEach(i => { invCost[i.id] = Number(i.costPrice || 0); });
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
  const localCost = costOf(sales);
  const partyCost = costOf(partyBill);
  const revenue = sum(sales) + sum(partyBill);
  const cogs = localCost + partyCost;
  const profit = revenue - cogs - sum(expenses);

  const entries = [...expenses, ...paidOuts, ...transfers, ...purchases].sort((a, b) => new Date(b.date) - new Date(a.date));

  const periodLabel = mode === "day"
    ? new Date(`${dayVal}T12:00:00`).toLocaleDateString("en-GB")
    : monthVal.split("-").reverse().join("/");

  // ---------- / / ----------
  const openNew = (type: string) => { setForm(emptyForm(type)); setIsEdit(false); setShowModal(true); };

  const openEdit = (st: any) => {
    setForm({ id: st.id, type: st.type, category: st.category || "Other", title: st.title || "", note: st.note || "", amount: String(st.amount ?? ""), creditorId: st.creditorId || "", date: toDateInput(st.date), origDate: toDateInput(st.date) });
    setIsEdit(true); setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(form.amount);
    if (!(amount > 0)) return alert("Enter the amount!");
    if (!form.date) return alert("Enter the date!");
    const title = form.title.trim();
    if (form.type === "PaidOut" && !title) return alert("Enter who you paid!");
    if (form.type === "Transfer" && !title) return alert("Enter which account it went to!");
    const data = { type: form.type, category: form.type === "Expense" ? form.category : "", title, note: form.note.trim(), amount, ...(form.type === "PaidOut" ? { creditorId: form.creditorId || "" } : {}) };
    try {
      if (isEdit) {
        await updateDoc(doc(db, "shop_statements", form.id), { ...data, ...(form.date !== form.origDate ? { date: dateToIso(form.date) } : {}) });
      } else {
        await addDoc(collection(db, "shop_statements"), { ...data, shop, date: dateToIso(form.date) });
      }
      setShowModal(false); alert("Saved!");
    } catch (error) { alert("Something went wrong!"); }
  };

  const handleDelete = async (id: string) => {
    if (!window.confirm("Delete this entry?")) return;
    try { await deleteDoc(doc(db, "shop_statements", id)); } catch (error) { alert("Something went wrong!"); }
  };

  const entryText = (st: any) => {
    if (st.type === "Expense") return `${CATEGORIES[st.category] || "Expense"}${st.title ? " - " + st.title : ""}`;
    if (st.type === "PaidOut") return `Paid to: ${st.title}${st.note ? " (" + st.note + ")" : ""}`;
    if (st.type === "Transfer") return `Account: ${st.title}${st.note ? " (" + st.note + ")" : ""}`;
    return st.title || "";
  };

  // ---------- PDF ----------
  const handlePdf = async () => {
    const pdf = new jsPDF();
    pdf.setFontSize(16);
    pdf.text(`${shop} - Accounts`, 14, 16);
    pdf.setFontSize(11);
    pdf.text(`${mode === "day" ? "Date" : "Month"}: ${periodLabel}`, 14, 23);

    const summaryRows = [
      ["Local Sales", sum(sales)],
      ["Party Payments Received", sum(partyPay)],
      ["Total Cash In", cashIn],
      ["Expenses", sum(expenses)],
      ["Payments Out (to people)", sum(paidOuts)],
      ["Transfers to Own Account", sum(transfers)],
      ...(sum(purchases) > 0 ? [["Purchases", sum(purchases)]] : []),
      ["Total Cash Out", cashOut],
      ["NET CASH", net],
      ["Party Sales Billed (credit, not cash)", sum(partyBill)],
    ];
    autoTable(pdf, {
      head: [["Profit / Loss", "Amount (BDT)"]],
      body: [
        ["Local Sales", r2(sum(sales))], ["Party Sales (billed)", r2(sum(partyBill))], ["Total Sales", r2(revenue)],
        ["Cost of goods sold", r2(cogs)], ["Expenses", r2(sum(expenses))], ["PROFIT / LOSS", r2(profit)],
      ],
      startY: 28, styles: { fontSize: 9 }, columnStyles: { 1: { halign: "right" } },
    });
    autoTable(pdf, { head: [["Cash Summary", "Amount (BDT)"]], body: summaryRows, startY: pdf.lastAutoTable.finalY + 8, styles: { fontSize: 9 }, columnStyles: { 1: { halign: "right" } } });
    let y = pdf.lastAutoTable.finalY + 10;

    const byDate = (list: any[]) => [...list].sort((a, b) => new Date(a.date) - new Date(b.date));
    const fmt = (iso: string) => new Date(iso).toLocaleDateString("en-GB");

    const addSection = (title: string, head: string[], rows: any[][], total: number) => {
      if (rows.length === 0) return;
      if (y > 250) { pdf.addPage(); y = 16; }
      pdf.setFontSize(11);
      pdf.setFont("helvetica", "bold");
      pdf.text(title, 14, y);
      pdf.setFont("helvetica", "normal");
      const foot = head.map((_, i) => i === head.length - 2 ? "Total" : i === head.length - 1 ? total : "");
      autoTable(pdf, { head: [head], body: rows, foot: [foot], startY: y + 3, styles: { fontSize: 8 }, columnStyles: { [head.length - 1]: { halign: "right" } } });
      y = pdf.lastAutoTable.finalY + 10;
    };

    addSection("Local Sales", ["Date", "Product", "Qty", "Amount"], byDate(sales).map(s => [fmt(s.date), s.title || "", s.qty || "", s.amount || 0]), sum(sales));
    addSection("Party Payments Received", ["Date", "Buyer", "Order", "Amount"], byDate(partyPay).map(t => [fmt(t.date), t.buyerName || "", t.orderNoRef || "-", t.amount || 0]), sum(partyPay));
    addSection("Expenses", ["Date", "Category", "Details", "Amount"], byDate(expenses).map(s => [fmt(s.date), s.category || "-", s.title || "", s.amount || 0]), sum(expenses));
    addSection("Payments Out (to people)", ["Date", "Paid To", "Note", "Amount"], byDate(paidOuts).map(s => [fmt(s.date), s.title || "", s.note || "", s.amount || 0]), sum(paidOuts));
    addSection("Transfers to Own Account", ["Date", "Account", "Note", "Amount"], byDate(transfers).map(s => [fmt(s.date), s.title || "", s.note || "", s.amount || 0]), sum(transfers));
    addSection("Purchases", ["Date", "Details", "Note", "Amount"], byDate(purchases).map(s => [fmt(s.date), s.title || "", s.note || "", s.amount || 0]), sum(purchases));

    const fileName = `Accounts_${shop}_${mode === "day" ? dayVal : monthVal}.pdf`;
    addPdfFooter(pdf);
    const file = new File([pdf.output("blob")], fileName, { type: "application/pdf" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: "দোকানের হিসাব / Shop Accounts" }); } catch (e) {}
    addPdfFooter(pdf);
    } else { pdf.save(fileName); }
  };

  const typeLabel = TYPE_INFO[form.type]?.label || "Entry";

  return (
    <div className="max-w-5xl mx-auto pb-10 px-2 md:px-0">
      <div className="flex items-center gap-3 mb-4">
        <button onClick={() => router.back()} className="bg-gray-100 p-2 rounded-lg"><ArrowLeft size={20} /></button>
        <div>
          <h2 className="text-xl md:text-2xl font-bold text-brand-navy">দোকানের হিসাব / Shop Accounts</h2>
          <p className="text-xs text-gray-500">{shop || "No shop selected"}</p>
        </div>
      </div>

      {!shop && <p className="bg-yellow-100 text-yellow-800 p-3 rounded-lg text-sm mb-4">Please open this page from the shop dashboard first.</p>}

      {/* / */}
      <div className="bg-white p-3 rounded-xl border mb-4">
        <div className="grid grid-cols-2 gap-2 mb-2">
          <button onClick={() => setMode("day")} className={`py-2 rounded-lg text-sm font-bold ${mode === "day" ? "bg-brand-navy text-white" : "bg-gray-100 text-gray-600"}`}>Daily Accounts</button>
          <button onClick={() => setMode("month")} className={`py-2 rounded-lg text-sm font-bold ${mode === "month" ? "bg-brand-navy text-white" : "bg-gray-100 text-gray-600"}`}>Monthly Accounts</button>
        </div>
        <div className="flex gap-2">
          {mode === "day"
            ? <input type="date" max={todayStr()} className="flex-1 border p-2 rounded" value={dayVal} onChange={e => e.target.value && setDayVal(e.target.value)} />
            : <input type="month" max={todayStr().slice(0, 7)} className="flex-1 border p-2 rounded" value={monthVal} onChange={e => e.target.value && setMonthVal(e.target.value)} />}
          <button onClick={() => { setDayVal(todayStr()); setMonthVal(todayStr().slice(0, 7)); }} className="px-3 py-2 border rounded text-sm">আজ / Today</button>
        </div>
      </div>

      {/* - */}
      <div className="bg-white rounded-xl border mb-4 overflow-hidden">
        <p className="bg-gray-100 px-3 py-2 text-sm font-bold text-gray-700">{mode === "day" ? "Daily" : "Monthly"} Profit / Loss: {periodLabel}</p>
        <div className="p-3 space-y-1 text-sm">
          <div className="flex justify-between"><span>লোকাল বিক্রি / Local Sales</span><b className="text-green-600">৳{r2(sum(sales))}</b></div>
          <div className="flex justify-between"><span>পার্টি বিল / Party Bill</span><b className="text-green-600">৳{r2(sum(partyBill))}</b></div>
          <div className="flex justify-between border-t pt-1"><span className="font-bold">মোট বিক্রি / Total Sales</span><b>৳{r2(revenue)}</b></div>
          <div className="flex justify-between pt-1"><span>Cost of Goods Sold</span><b className="text-orange-600">− ৳{r2(cogs)}</b></div>
          <div className="flex justify-between"><span>খরচ / Expense</span><b className="text-red-600">− ৳{r2(sum(expenses))}</b></div>
        </div>
        <div className={`px-3 py-3 flex justify-between items-center ${profit >= 0 ? "bg-green-50" : "bg-red-50"}`}>
          <span className="font-bold text-brand-navy">{profit >= 0 ? "Profit" : "Loss"}</span>
          <span className={`text-xl font-bold ${profit >= 0 ? "text-green-700" : "text-red-700"}`}>৳{r2(Math.abs(profit))}</span>
        </div>
        <p className="px-3 py-2 text-xs text-gray-500 border-t">Before expenses: profit from local sales ৳{r2(sum(sales) - localCost)}, profit from party bill ৳{r2(sum(partyBill) - partyCost)}. Party bill is counted (whether payment is received or not).</p>
        {unknownCost > 0 && <p className="px-3 py-2 text-xs bg-yellow-100 text-yellow-800">{unknownCost} sales have no cost price, so they are not counted.</p>}
      </div>

      {/* */}
      <div className="bg-white rounded-xl border mb-4 overflow-hidden">
        <p className="bg-gray-100 px-3 py-2 text-sm font-bold text-gray-700">{mode === "day" ? "Daily" : "Monthly"} Cash Accounts: {periodLabel}</p>
        <div className="p-3 space-y-1 text-sm">
          <div className="flex justify-between"><span>লোকাল বিক্রি / Local Sales</span><b className="text-green-600">৳{sum(sales)}</b></div>
          <div className="flex justify-between"><span>পার্টির কাছ থেকে পাওয়া / Received</span><b className="text-green-600">৳{sum(partyPay)}</b></div>
          <div className="flex justify-between border-t pt-1"><span className="font-bold">Total Cash In</span><b className="text-green-700">৳{cashIn}</b></div>
          <div className="flex justify-between pt-2"><span>খরচ / Expense</span><b className="text-red-600">৳{sum(expenses)}</b></div>
          <div className="flex justify-between"><span>পেমেন্ট / Payment (to others)</span><b className="text-orange-600">৳{sum(paidOuts)}</b></div>
          <div className="flex justify-between"><span>ট্রান্সফার / Transfer to Own Account</span><b className="text-purple-600">৳{sum(transfers)}</b></div>
          {sum(purchases) > 0 && <div className="flex justify-between"><span>মাল কেনা / Purchase</span><b className="text-blue-600">৳{sum(purchases)}</b></div>}
          <div className="flex justify-between border-t pt-1"><span className="font-bold">Total Cash Out</span><b className="text-red-700">৳{cashOut}</b></div>
        </div>
        <div className={`px-3 py-3 flex justify-between items-center ${net >= 0 ? "bg-green-50" : "bg-red-50"}`}>
          <span className="font-bold text-brand-navy">নিট নগদ / Net Cash</span>
          <span className={`text-xl font-bold ${net >= 0 ? "text-green-700" : "text-red-700"}`}>৳{net}</span>
        </div>
        <p className="px-3 py-2 text-xs text-gray-500 border-t">Party Bill on Due: ৳{sum(partyBill)} (not counted in cash)</p>
      </div>

      {/* */}
      <div className="grid grid-cols-3 gap-2 mb-2">
        <button disabled={!shop} onClick={() => openNew("Expense")} className="bg-red-600 text-white py-3 rounded-lg text-sm font-bold disabled:opacity-50">+ Expense</button>
        <button disabled={!shop} onClick={() => openNew("PaidOut")} className="bg-orange-500 text-white py-3 rounded-lg text-sm font-bold disabled:opacity-50">+ Payment</button>
        <button disabled={!shop} onClick={() => openNew("Transfer")} className="bg-purple-600 text-white py-3 rounded-lg text-sm font-bold disabled:opacity-50">+ Own Transfer</button>
      </div>
      <button onClick={handlePdf} className="w-full bg-brand-navy text-white py-2 rounded-lg text-sm mb-4 flex items-center justify-center gap-2"><Share2 size={16} /> Share Accounts PDF</button>

      {/* / / */}
      <h3 className="font-bold text-gray-700 mb-2">Expense, Payment and Transfer ({entries.length})</h3>
      <div className="space-y-2 mb-6">
        {entries.length === 0 && <p className="text-center text-sm text-gray-500 py-4">No entries in this period.</p>}
        {entries.map(st => {
          const info = TYPE_INFO[st.type] || TYPE_INFO.Expense;
          return (
            <div key={st.id} className="bg-white border rounded-lg p-3 flex justify-between items-start gap-2">
              <div className="min-w-0">
                <p className={`text-xs font-bold ${info.color}`}>{info.label} • {new Date(st.date).toLocaleDateString("en-GB")}</p>
                <p className="text-sm text-gray-700 break-words">{entryText(st)}</p>
              </div>
              <div className="text-right shrink-0">
                <p className={`font-bold ${info.color}`}>৳{st.amount}</p>
                <div className="flex gap-1 justify-end mt-1">
                  <button onClick={() => openEdit(st)} className="p-1.5 text-blue-600 bg-blue-50 rounded"><Edit size={14} /> Edit</button>
                  <button onClick={() => handleDelete(st.id)} className="p-1.5 text-red-600 bg-red-50 rounded"><Trash2 size={14} /></button>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Local Sales ( ) */}
      <div className="bg-white border rounded-lg p-3 mb-3 flex justify-between items-center">
        <div>
          <p className="text-sm font-bold text-green-700">Local Sales ({sales.length})</p>
          <p className="text-xs text-gray-500">Total ৳{sum(sales)}. Go to Sales History to edit or delete.</p>
        </div>
        <button onClick={() => router.push(`/sales?shop=${shop}`)} className="px-3 py-2 bg-green-50 text-green-700 rounded-lg text-sm font-bold">দেখুন / View</button>
      </div>

      {/* Received from Party ( ) */}
      <div className="bg-white border rounded-lg p-3">
        <p className="text-sm font-bold text-green-700 mb-1">Received from Party ({partyPay.length})</p>
        <p className="text-xs text-gray-500 mb-2">Go to the Buyers page to edit or delete.</p>
        {partyPay.length === 0 && <p className="text-xs text-gray-400">No payment received in this period.</p>}
        {[...partyPay].sort((a, b) => new Date(b.date) - new Date(a.date)).map(t => (
          <div key={t.id} className="flex justify-between text-sm border-t py-1">
            <span className="text-gray-700">{t.buyerName} {t.orderNoRef ? `(Order ${t.orderNoRef})` : ""}</span>
            <b className="text-green-600">৳{t.amount}</b>
          </div>
        ))}
      </div>

      {/* */}
      {showModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white p-5 rounded-xl w-full max-w-sm max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold mb-4">{isEdit ? `Edit ${typeLabel}` : `New ${typeLabel}`}</h3>
            <form onSubmit={handleSave} className="space-y-3">
              <div><label className="text-xs font-medium">তারিখ / Date</label><input type="date" required max={todayStr()} className="w-full border p-2 rounded" value={form.date} onChange={e => setForm({ ...form, date: e.target.value })} /></div>

              {form.type === "Expense" && (
                <>
                  <div>
                    <label className="text-xs font-medium">Expense Type</label>
                    <select className="w-full border p-2 rounded" value={form.category} onChange={e => setForm({ ...form, category: e.target.value })}>
                      {Object.keys(CATEGORIES).map(k => <option key={k} value={k}>{CATEGORIES[k]}</option>)}
                    </select>
                  </div>
                  <div><label className="text-xs font-medium">Details (optional)</label><input className="w-full border p-2 rounded" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></div>
                </>
              )}

              {form.type === "PaidOut" && (
                <>
                  {creditors.length > 0 && (
                    <div>
                      <label className="text-xs font-medium">Are you paying someone from the Due list? (Leave blank if not)</label>
                      <select className="w-full border p-2 rounded" value={form.creditorId} onChange={e => { const c = creditors.find(x => x.id === e.target.value); setForm({ ...form, creditorId: e.target.value, title: c ? c.name : form.title }); }}>
                        <option value="">-- No, paid someone else --</option>
                        {creditors.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
                      </select>
                      {form.creditorId && <p className="text-[11px] text-green-700 mt-1">Their due will reduce automatically.</p>}
                    </div>
                  )}
                  <div><label className="text-xs font-medium">Paid To (Name)</label><input required readOnly={!!form.creditorId} className={`w-full border p-2 rounded ${form.creditorId ? "bg-gray-100 text-gray-600" : ""}`} value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></div>
                  <div><label className="text-xs font-medium">For What (optional)</label><input className="w-full border p-2 rounded" value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} /></div>
                </>
              )}

              {form.type === "Transfer" && (
                <>
                  <div><label className="text-xs font-medium">Which Account (e.g. bKash, Bank, Owner Name)</label><input required className="w-full border p-2 rounded" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></div>
                  <div><label className="text-xs font-medium">নোট (ইচ্ছা হলে) / Note</label><input className="w-full border p-2 rounded" value={form.note} onChange={e => setForm({ ...form, note: e.target.value })} /></div>
                </>
              )}

              {form.type === "Purchase" && (
                <div><label className="text-xs font-medium">Details</label><input className="w-full border p-2 rounded" value={form.title} onChange={e => setForm({ ...form, title: e.target.value })} /></div>
              )}

              <div><label className="text-xs font-medium">টাকা / Amount (৳)</label><input required type="number" step="any" className="w-full border p-2 rounded text-lg font-bold" value={form.amount} onChange={e => setForm({ ...form, amount: e.target.value })} /></div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 border rounded">বাতিল / Cancel</button>
                <button type="submit" className="px-4 py-2 bg-brand-navy text-white rounded">সেভ করুন / Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function ShopStatementPage() {
  return (
    <Suspense fallback={<div className="text-center py-10">Loading...</div>}>
      <ShopStatementContent />
    </Suspense>
  );
}
