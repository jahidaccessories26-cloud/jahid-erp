// @ts-nocheck
"use client";
import { useState, useEffect, Suspense } from "react";
import { db } from "../../lib/firebase";
import { addPdfFooter } from "../../lib/pdfFooter";
import { collection, onSnapshot, query, where, getDocs, doc, updateDoc, deleteDoc, addDoc, increment } from "firebase/firestore";
import { useSearchParams, useRouter } from "next/navigation";
import { Search, ArrowLeft, PlusCircle, Edit, Trash2, Building, Share2, Wallet, ShoppingBag, ChevronDown, ChevronUp } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

// । , ।
const STOCK_START_DATE = "2026-11-18";

const toDateInput = (iso: string) => {
  const d = new Date(iso);
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${m}-${day}`;
};
const todayStr = () => toDateInput(new Date().toISOString());
const isOldDate = (dateStr: string) => dateStr < STOCK_START_DATE;
const dateToIso = (dateStr: string) => dateStr === todayStr() ? new Date().toISOString() : new Date(`${dateStr}T12:00:00`).toISOString();

const makeEmptySale = () => ({ id: "", productId: "", productName: "", qty: "", salePrice: "", amount: "", costPrice: 0, oldQty: 0, date: todayStr(), origDate: "", noStock: false });
const makeEmptyPayment = () => ({ id: "", amount: "", note: "", oldAmount: 0, date: todayStr(), origDate: "" });

function BuyerStatementContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const shopParam = searchParams.get("shop") || "";

  const [buyers, setBuyers] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [selectedBuyer, setSelectedBuyer] = useState<any>(null);
  const [allDocs, setAllDocs] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [openOrderId, setOpenOrderId] = useState("");

  // 
  const [showBuyerModal, setShowBuyerModal] = useState(false);
  const [buyerFormData, setBuyerFormData] = useState({ id: "", name: "", companyName: "", shop: shopParam });

  // 
  const [showOrderModal, setShowOrderModal] = useState(false);
  const [orderForm, setOrderForm] = useState({ id: "", orderNo: "", styleNo: "" });

  // 
  const [activeOrder, setActiveOrder] = useState<any>(null);

  // 
  const [showSaleModal, setShowSaleModal] = useState(false);
  const [isEditDelivery, setIsEditDelivery] = useState(false);
  const [saleData, setSaleData] = useState<any>(makeEmptySale());
  const [prodSearch, setProdSearch] = useState("");
  const [showList, setShowList] = useState(false);

  // 
  const [showPaymentModal, setShowPaymentModal] = useState(false);
  const [isEditPayment, setIsEditPayment] = useState(false);
  const [paymentData, setPaymentData] = useState<any>(makeEmptyPayment());

  useEffect(() => {
    const unsubBuyers = onSnapshot(query(collection(db, "buyers")), (snapshot) => {
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setBuyers(data.filter(b => shopParam === "" || b.shop === shopParam));
    });

    const unsubProducts = onSnapshot(query(collection(db, "shop_inventories")), (snapshot) => {
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setProducts(data.filter(p => shopParam === "" || p.shop === shopParam));
    });

    return () => { unsubBuyers(); unsubProducts(); };
  }, [shopParam]);

  // (, , )
  useEffect(() => {
    if (!selectedBuyer) { setAllDocs([]); return; }
    const unsub = onSnapshot(query(collection(db, "buyer_orders"), where("buyerId", "==", selectedBuyer.id)), (snapshot) => {
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      setAllDocs(data.sort((a, b) => new Date(b.date) - new Date(a.date)));
    });
    return () => unsub();
  }, [selectedBuyer]);

  // ---------- ----------
  const orders = allDocs.filter(t => t.type === "Order");
  const txs = allDocs.filter(t => t.type === "Delivery" || t.type === "Payment");
  const sumBill = (list: any[]) => list.filter(t => t.type === "Delivery").reduce((s, t) => s + Number(t.amount || 0), 0);
  const sumPaid = (list: any[]) => list.filter(t => t.type === "Payment").reduce((s, t) => s + Number(t.amount || 0), 0);
  const txOfOrder = (order: any) => txs.filter(t => t.orderId ? t.orderId === order.id : (t.orderNo === order.orderNo || t.orderNoRef === order.orderNo));
  const orphanTx = txs.filter(t => !orders.some(o => txOfOrder(o).includes(t)));

  // ---------- ----------
  const handleBuyerSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (buyerFormData.id) {
        await updateDoc(doc(db, "buyers", buyerFormData.id), { name: buyerFormData.name, companyName: buyerFormData.companyName });
      } else {
        await addDoc(collection(db, "buyers"), { ...buyerFormData, createdAt: new Date().toISOString() });
      }
      setShowBuyerModal(false); alert("Saved!");
    } catch (error) { alert("Something went wrong!"); }
  };

  const handleDeleteBuyer = async (buyer: any) => {
    try {
      const snap = await getDocs(query(collection(db, "buyer_orders"), where("buyerId", "==", buyer.id)));
      if (!snap.empty) return alert("This buyer has orders or transactions. Delete those first.");
      if (!window.confirm("Delete this buyer?")) return;
      await deleteDoc(doc(db, "buyers", buyer.id));
    } catch (error) { alert("Something went wrong!"); }
  };

  // ---------- ----------
  const handleOrderSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const orderNo = orderForm.orderNo.trim();
    const styleNo = orderForm.styleNo.trim();
    if (!orderNo) return alert("Enter the order number!");
    if (orders.some(o => o.orderNo === orderNo && o.id !== orderForm.id)) return alert("This order number already exists!");
    try {
      if (orderForm.id) {
        const order = orders.find(o => o.id === orderForm.id);
        const related = txOfOrder(order);
        await updateDoc(doc(db, "buyer_orders", orderForm.id), { orderNo, styleNo });
        await Promise.all(related.map(t => updateDoc(doc(db, "buyer_orders", t.id),
          t.type === "Delivery" ? { orderNo, styleNo, orderId: order.id } : { orderNoRef: orderNo, orderId: order.id }
        )));
      } else {
        await addDoc(collection(db, "buyer_orders"), {
          type: "Order", shop: shopParam, buyerId: selectedBuyer.id, buyerName: selectedBuyer.name,
          companyName: selectedBuyer.companyName, orderNo, styleNo, date: new Date().toISOString()
        });
      }
      setShowOrderModal(false); alert("Saved!");
    } catch (error) { alert("Something went wrong!"); }
  };

  const handleDeleteOrderCard = async (order: any) => {
    if (txOfOrder(order).length > 0) return alert("This order has goods or payment entries. Delete those first.");
    if (!window.confirm("Delete this order?")) return;
    try { await deleteDoc(doc(db, "buyer_orders", order.id)); } catch (error) { alert("Something went wrong!"); }
  };

  // ---------- ----------
  const openDelivery = (order: any) => {
    setActiveOrder(order); setIsEditDelivery(false); setSaleData(makeEmptySale());
    setProdSearch(""); setShowList(false); setShowSaleModal(true);
  };

  const handleSaleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const qty = Number(saleData.qty);
    if (!(qty > 0)) return alert("Enter the quantity!");
    if (!saleData.date) return alert("Enter the date!");
    try {
      if (isEditDelivery) {
        const dateChanged = saleData.date !== saleData.origDate;
        if (dateChanged) {
          if (saleData.noStock && !isOldDate(saleData.date)) return alert("This is an old entry, stock was not reduced. The date cannot be moved to a recent date.");
          if (!saleData.noStock && isOldDate(saleData.date)) return alert("Stock was reduced for this delivery. The date cannot be made old. Delete it and enter it again.");
        }
        if (!saleData.noStock) {
          const diff = qty - Number(saleData.oldQty);
          if (diff !== 0 && saleData.productId) {
            const prod = products.find(p => p.id === saleData.productId);
            if (diff > 0 && (!prod || prod.stock < diff)) return alert("Not enough stock!");
            await updateDoc(doc(db, "shop_inventories", saleData.productId), { stock: increment(-diff) });
          }
        }
        await updateDoc(doc(db, "buyer_orders", saleData.id), {
          qty, amount: Number(saleData.amount), price: Number(saleData.salePrice),
          ...(dateChanged ? { date: dateToIso(saleData.date) } : {})
        });
        alert("Updated!");
      } else {
        if (!saleData.productId) return alert("Please select a product from the list first!");
        const prod = products.find(p => p.id === saleData.productId);
        if (!prod) return alert("Product not found!");
        const noStock = isOldDate(saleData.date);
        if (!noStock) {
          if (prod.stock < qty) return alert("Not enough stock!");
          await updateDoc(doc(db, "shop_inventories", prod.id), { stock: increment(-qty) });
        }
        await addDoc(collection(db, "buyer_orders"), {
          type: "Delivery", shop: shopParam, buyerId: selectedBuyer.id, buyerName: selectedBuyer.name,
          companyName: selectedBuyer.companyName, orderId: activeOrder.id, orderNo: activeOrder.orderNo, styleNo: activeOrder.styleNo || "",
          productId: saleData.productId, productName: saleData.productName,
          qty, price: Number(saleData.salePrice), amount: Number(saleData.amount), costPrice: Number(prod.costPrice || 0),
          noStock, date: dateToIso(saleData.date)
        });
        alert(noStock ? "Old delivery saved (stock not changed)!" : "Delivery saved!");
      }
      setShowSaleModal(false); setProdSearch(""); setShowList(false);
    } catch (error) { alert("Something went wrong!"); }
  };

  // ---------- ----------
  const openPayment = (order: any) => {
    setActiveOrder(order); setIsEditPayment(false); setPaymentData(makeEmptyPayment()); setShowPaymentModal(true);
  };

  const activeOrderDue = () => {
    if (!activeOrder || !activeOrder.id) return null;
    const list = txOfOrder(activeOrder);
    return sumBill(list) - sumPaid(list) + (isEditPayment ? Number(paymentData.oldAmount || 0) : 0);
  };

  const handlePaymentSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(paymentData.amount);
    if (!(amount > 0)) return alert("Enter the amount!");
    if (!paymentData.date) return alert("Enter the date!");
    const due = activeOrderDue();
    if (due !== null && amount > due) {
      if (!window.confirm(`Due for this order is ৳${due}. You are receiving ৳${amount}, which is more than the due. Save anyway?`)) return;
    }
    try {
      if (isEditPayment) {
        const dateChanged = paymentData.date !== paymentData.origDate;
        await updateDoc(doc(db, "buyer_orders", paymentData.id), {
          amount, details: paymentData.note,
          ...(dateChanged ? { date: dateToIso(paymentData.date) } : {})
        });
        alert("Updated!");
      } else {
        await addDoc(collection(db, "buyer_orders"), {
          type: "Payment", shop: shopParam, buyerId: selectedBuyer.id, buyerName: selectedBuyer.name,
          orderId: activeOrder.id, orderNoRef: activeOrder.orderNo, amount, details: paymentData.note, date: dateToIso(paymentData.date)
        });
        alert("Payment received saved!");
      }
      setShowPaymentModal(false);
    } catch (error) { alert("Something went wrong!"); }
  };

  // ---------- / ----------
  const openEditTx = (t: any, order: any) => {
    setActiveOrder(order || { id: "", orderNo: t.orderNo || t.orderNoRef || "", styleNo: t.styleNo || "" });
    if (t.type === "Payment") {
      setIsEditPayment(true);
      setPaymentData({ id: t.id, amount: String(t.amount ?? ""), note: t.details || "", oldAmount: Number(t.amount || 0), date: toDateInput(t.date), origDate: toDateInput(t.date) });
      setShowPaymentModal(true);
    } else {
      setIsEditDelivery(true); setProdSearch(""); setShowList(false);
      setSaleData({ id: t.id, productId: t.productId || "", productName: t.productName || "", qty: String(t.qty ?? ""), salePrice: String(t.price ?? ""), amount: String(t.amount ?? ""), costPrice: Number(t.costPrice || 0), oldQty: Number(t.qty || 0), date: toDateInput(t.date), origDate: toDateInput(t.date), noStock: !!t.noStock });
      setShowSaleModal(true);
    }
  };

  const handleDeleteTx = async (t: any) => {
    const msg = t.type === "Delivery"
      ? (t.noStock ? "Delete this old delivery? (Stock will not change)" : "If you delete this delivery, stock will come back. Are you sure?")
      : "Delete this payment entry?";
    if (!window.confirm(msg)) return;
    try {
      if (t.type === "Delivery" && t.productId && !t.noStock) {
        await updateDoc(doc(db, "shop_inventories", t.productId), { stock: increment(Number(t.qty || 0)) });
      }
      await deleteDoc(doc(db, "buyer_orders", t.id));
    } catch (error) { alert("Something went wrong!"); }
  };

  // ---------- PDF ----------
  const handleShareStatement = async () => {
    if (txs.length === 0) return alert("No data!");
    const pdf = new jsPDF();
    const totalBill = sumBill(txs);
    const totalPaid = sumPaid(txs);
    const due = totalBill - totalPaid;
    const fmt = (n: any) => "Tk " + (Math.round(Number(n || 0) * 100) / 100).toLocaleString("en-IN");
    const today = new Date().toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" });

    // Header band with logo
    pdf.setFillColor(31, 45, 92);
    pdf.rect(0, 0, 210, 34, "F");
    pdf.setFillColor(201, 162, 39);
    pdf.rect(0, 34, 210, 1.6, "F");
    try {
      const svgText = await (await fetch("/logo-dark.svg")).text();
      const img = new Image();
      await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svgText); });
      const canvas = document.createElement("canvas");
      canvas.width = 1200; canvas.height = 400;
      canvas.getContext("2d").drawImage(img, 0, 0, 1200, 400);
      pdf.addImage(canvas.toDataURL("image/png"), "PNG", 12, 5, 72, 24);
    } catch (e) {
      pdf.setTextColor(255, 255, 255); pdf.setFont("helvetica", "bold"); pdf.setFontSize(18);
      pdf.text("Jahid Accessories", 14, 16);
    }
    pdf.setTextColor(255, 255, 255);
    pdf.setFont("helvetica", "normal"); pdf.setFontSize(9.5);
    pdf.text("M-2 Mayakatara, Dhaka-1100", 196, 12, { align: "right" });
    pdf.text("Phone: 01701665861", 196, 18, { align: "right" });
    pdf.text("jahidaccessories26@gmail.com", 196, 24, { align: "right" });
    pdf.setFont("helvetica", "bold"); pdf.setFontSize(10);
    pdf.text("Mirpur  |  Sadarghat", 196, 30, { align: "right" });

    pdf.setTextColor(31, 45, 92);
    pdf.setFontSize(16); pdf.setFont("helvetica", "bold");
    pdf.text("Party Statement", 14, 46);
    pdf.setFontSize(10.5); pdf.setFont("helvetica", "normal"); pdf.setTextColor(60, 60, 60);
    pdf.text(`Party: ${selectedBuyer.companyName || "-"}`, 14, 53);
    pdf.text(`Buyer: ${selectedBuyer.name || "-"}`, 14, 59);
    pdf.text(`Date: ${today}`, 196, 53, { align: "right" });

    // Summary boxes
    const boxes = [["Total Bill", fmt(totalBill)], ["Total Received", fmt(totalPaid)], ["Total Due", fmt(due)]];
    boxes.forEach((b, i) => {
      const x = 14 + i * 62;
      pdf.setFillColor(i === 2 ? 251 : 246, i === 2 ? 246 : 244, i === 2 ? 227 : 239);
      pdf.setDrawColor(201, 162, 39);
      pdf.roundedRect(x, 64, 58, 16, 2, 2, "FD");
      pdf.setFontSize(8.5); pdf.setTextColor(110, 110, 110); pdf.setFont("helvetica", "normal");
      pdf.text(b[0], x + 29, 69.5, { align: "center" });
      pdf.setFontSize(12); pdf.setFont("helvetica", "bold");
      pdf.setTextColor(i === 2 ? 185 : 31, i === 2 ? 28 : 45, i === 2 ? 28 : 92);
      pdf.text(b[1], x + 29, 76, { align: "center" });
    });

    const sections = [...orders].reverse()
      .map(o => ({ title: `Order: ${o.orderNo}   |   Style: ${o.styleNo || "-"}`, list: txOfOrder(o), showOrder: false }))
      .filter(s => s.list.length > 0);
    if (orphanTx.length > 0) sections.push({ title: "Other Entries", list: orphanTx, showOrder: true });

    let y = 88;
    sections.forEach(sec => {
      if (y > 245) { pdf.addPage(); y = 16; }
      pdf.setFontSize(11); pdf.setFont("helvetica", "bold"); pdf.setTextColor(31, 45, 92);
      pdf.text(sec.title, 14, y);
      const b = sumBill(sec.list);
      const p = sumPaid(sec.list);
      const rows = [...sec.list].sort((a, c) => new Date(a.date) - new Date(c.date)).map(t => {
        const dateStr = new Date(t.date).toLocaleDateString("en-GB");
        const orderTag = sec.showOrder ? `[${t.orderNo || t.orderNoRef || "-"}] ` : "";
        if (t.type === "Delivery") return [dateStr, `${orderTag}${t.productName || ""}`, t.qty || "", t.price || "", fmt(t.amount || 0), ""];
        return [dateStr, `${orderTag}Payment${t.details ? " - " + t.details : ""}`, "", "", "", fmt(t.amount || 0)];
      });
      autoTable(pdf, {
        head: [["Date", "Details", "Qty", "Rate", "Bill", "Received"]],
        body: rows,
        foot: [["", `Due: ${fmt(b - p)}`, "", "", fmt(b), fmt(p)]],
        startY: y + 3,
        styles: { fontSize: 8.5, cellPadding: 2 },
        headStyles: { fillColor: [31, 45, 92], textColor: 255, fontStyle: "bold" },
        footStyles: { fillColor: [251, 246, 227], textColor: [31, 45, 92], fontStyle: "bold" },
        alternateRowStyles: { fillColor: [248, 246, 240] },
        columnStyles: { 2: { halign: "right" }, 3: { halign: "right" }, 4: { halign: "right" }, 5: { halign: "right" } },
      });
      y = (pdf.lastAutoTable ? pdf.lastAutoTable.finalY : y + 20) + 10;
    });

    // Footer on every page
    const pages = pdf.getNumberOfPages();
    for (let i = 1; i <= pages; i++) {
      pdf.setPage(i);
      pdf.setFontSize(8); pdf.setFont("helvetica", "normal"); pdf.setTextColor(130, 130, 130);
      pdf.text("Jahid Accessories  |  M-2 Mayakatara, Dhaka-1100  |  01701665861", 14, 290);
      pdf.text(`Page ${i} of ${pages}`, 196, 290, { align: "right" });
    }

    const fileName = `Statement_${selectedBuyer.companyName || ""}_${selectedBuyer.name}.pdf`;
    addPdfFooter(pdf);
    const file = new File([pdf.output("blob")], fileName, { type: "application/pdf" });
    if (navigator.canShare && navigator.canShare({ files: [file] })) {
      try { await navigator.share({ files: [file], title: "Party Statement - Jahid Accessories" }); } catch (e) {}
    addPdfFooter(pdf);
    } else { pdf.save(fileName); }
  };

  const searchedProducts = products.filter(p => (p.productName || "").toLowerCase().includes(prodSearch.toLowerCase())).slice(0, 5);

  // ( / )
  const renderTx = (t: any, order: any) => (
    <div key={t.id} className="bg-white border rounded-lg p-2 flex justify-between items-start gap-2">
      <div className="min-w-0">
        <p className={`text-xs font-bold ${t.type === 'Payment' ? 'text-green-600' : 'text-blue-600'}`}>
          {t.type === "Payment" ? "Received" : "Goods Delivered"} • {new Date(t.date).toLocaleDateString("en-GB")}{t.noStock && <span className="ml-1 text-[10px] bg-yellow-100 text-yellow-800 px-1 rounded">Old</span>}
        </p>
        <p className="text-xs text-gray-600 break-words">
          {t.type === "Delivery" ? `${t.productName} (${t.qty} pcs × ৳${t.price || 0})` : (t.details || "Payment")}
        </p>
      </div>
      <div className="text-right shrink-0">
        <p className={`font-bold ${t.type === 'Payment' ? 'text-green-600' : 'text-blue-600'}`}>৳{t.amount}</p>
        <div className="flex gap-1 justify-end mt-1">
          <button onClick={() => openEditTx(t, order)} className="p-1.5 text-blue-600 bg-blue-50 rounded"><Edit size={14} /> Edit</button>
          <button onClick={() => handleDeleteTx(t)} className="p-1.5 text-red-600 bg-red-50 rounded"><Trash2 size={14} /></button>
        </div>
      </div>
    </div>
  );

  // ================= =================
  if (selectedBuyer) {
    const totalBill = sumBill(txs);
    const totalPaid = sumPaid(txs);
    const due = totalBill - totalPaid;
    const payDue = activeOrderDue();

    return (
      <div className="max-w-5xl mx-auto pb-10 px-2 md:px-0">
        <div className="flex flex-col md:flex-row md:items-center justify-between mb-4 gap-3">
          <div className="flex items-center gap-3">
            <button onClick={() => { setSelectedBuyer(null); setOpenOrderId(""); }} className="bg-gray-100 p-2 rounded-lg"><ArrowLeft size={20} /></button>
            <div>
              <h2 className="text-xl md:text-2xl font-bold text-brand-navy">{selectedBuyer.companyName}</h2>
              <p className="text-sm font-medium text-gray-600">{selectedBuyer.name}</p>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button onClick={() => { setOrderForm({ id: "", orderNo: "", styleNo: "" }); setShowOrderModal(true); }} className="bg-green-600 text-white px-4 py-2 rounded-lg text-sm font-bold flex items-center gap-1 flex-1 md:flex-none justify-center"><PlusCircle size={16} /> New Order</button>
            <button onClick={handleShareStatement} className="bg-brand-navy text-white px-3 py-2 rounded-lg text-sm flex items-center gap-1"><Share2 size={16} /> Share Statement PDF</button>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2 mb-4">
          <div className="bg-white p-3 rounded-xl border-t-4 border-blue-500 text-center">
            <p className="text-xs text-gray-500">মোট বিল / Total Bill</p>
            <p className="font-bold text-blue-600 text-lg">৳{totalBill}</p>
          </div>
          <div className="bg-white p-3 rounded-xl border-t-4 border-green-500 text-center">
            <p className="text-xs text-gray-500">মোট পাওয়া / Total Received</p>
            <p className="font-bold text-green-600 text-lg">৳{totalPaid}</p>
          </div>
          <div className="bg-white p-3 rounded-xl border-t-4 border-red-500 text-center">
            <p className="text-xs text-gray-500">মোট বাকি / Total Due</p>
            <p className="font-bold text-red-600 text-lg">৳{due}</p>
          </div>
        </div>

        {orders.length === 0 && orphanTx.length === 0 && (
          <p className="text-center py-8 text-gray-500">No orders yet. Tap the green "New Order" button above to create an order.</p>
        )}

        {orders.map(order => {
          const list = txOfOrder(order);
          const b = sumBill(list);
          const p = sumPaid(list);
          const isOpen = openOrderId === order.id;
          return (
            <div key={order.id} className="bg-white rounded-xl border shadow-sm mb-3 overflow-hidden">
              <div className="p-3 flex justify-between items-start">
                <div>
                  <p className="font-bold text-brand-navy text-lg">Order: {order.orderNo}</p>
                  <p className="text-sm text-gray-600">Style: {order.styleNo || "-"}</p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => { setOrderForm({ id: order.id, orderNo: order.orderNo, styleNo: order.styleNo || "" }); setShowOrderModal(true); }} className="p-2 text-blue-600 bg-blue-50 rounded-lg"><Edit size={16} /> Edit</button>
                  <button onClick={() => handleDeleteOrderCard(order)} className="p-2 text-red-600 bg-red-50 rounded-lg"><Trash2 size={16} /></button>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 px-3 pb-3 text-center">
                <div className="bg-blue-50 rounded-lg py-2"><p className="text-[11px] text-gray-500">Bill</p><p className="font-bold text-blue-600">৳{b}</p></div>
                <div className="bg-green-50 rounded-lg py-2"><p className="text-[11px] text-gray-500">Received</p><p className="font-bold text-green-600">৳{p}</p></div>
                <div className="bg-red-50 rounded-lg py-2"><p className="text-[11px] text-gray-500">বাকি / Due</p><p className="font-bold text-red-600">৳{b - p}</p></div>
              </div>

              <div className="grid grid-cols-2 gap-2 px-3 pb-3">
                <button onClick={() => openDelivery(order)} className="bg-blue-600 text-white py-3 rounded-lg font-bold flex items-center justify-center gap-1"><ShoppingBag size={18} /> Deliver Goods</button>
                <button onClick={() => openPayment(order)} className="bg-green-600 text-white py-3 rounded-lg font-bold flex items-center justify-center gap-1"><Wallet size={18} /> Receive Payment</button>
              </div>

              <button onClick={() => setOpenOrderId(isOpen ? "" : order.id)} className="w-full border-t py-2 text-sm text-gray-600 flex items-center justify-center gap-1">
                {isOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />} View Transactions ({list.length})
              </button>
              {isOpen && (
                <div className="bg-gray-50 p-3 space-y-2">
                  {list.length === 0 && <p className="text-center text-xs text-gray-500">No transactions yet.</p>}
                  {list.map(t => renderTx(t, order))}
                </div>
              )}
            </div>
          );
        })}

        {orphanTx.length > 0 && (
          <div className="bg-white rounded-xl border border-orange-300 shadow-sm mb-3 overflow-hidden">
            <div className="p-3">
              <p className="font-bold text-orange-600">Other Entries (not matched to any order card)</p>
              <p className="text-xs text-gray-500">Bill ৳{sumBill(orphanTx)} | Received ৳{sumPaid(orphanTx)} | Due ৳{sumBill(orphanTx) - sumPaid(orphanTx)}</p>
            </div>
            <div className="bg-gray-50 p-3 space-y-2">
              {orphanTx.map(t => renderTx(t, null))}
            </div>
          </div>
        )}

        {/* New Order / */}
        {showOrderModal && (
          <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
            <div className="bg-white p-5 rounded-xl w-full max-w-sm max-h-[90vh] overflow-y-auto">
              <h3 className="text-lg font-bold mb-4">{orderForm.id ? "Edit Order" : "New Order"}</h3>
              <form onSubmit={handleOrderSave} className="space-y-3">
                <div><label className="text-xs">Order Number</label><input required className="w-full border p-2 rounded" value={orderForm.orderNo} onChange={e => setOrderForm({ ...orderForm, orderNo: e.target.value })} placeholder="e.g. 4554" /></div>
                <div><label className="text-xs">Style Number</label><input required className="w-full border p-2 rounded" value={orderForm.styleNo} onChange={e => setOrderForm({ ...orderForm, styleNo: e.target.value })} /></div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowOrderModal(false)} className="px-4 py-2 border rounded">বাতিল / Cancel</button>
                  <button type="submit" className="px-4 py-2 bg-green-600 text-white rounded">সেভ করুন / Save</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* */}
        {showSaleModal && (
          <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
            <div className="bg-white p-5 rounded-xl w-full max-w-sm max-h-[90vh] overflow-y-auto">
              <h3 className="text-lg font-bold mb-2">{isEditDelivery ? "Edit Delivery" : "Deliver Goods"}</h3>
              <div className="bg-blue-50 text-blue-800 text-sm font-bold p-2 rounded mb-3">
                Order: {activeOrder?.orderNo} | Style: {activeOrder?.styleNo || "-"}
              </div>
              <form onSubmit={handleSaleSave} className="space-y-3">
                <div>
                  <label className="text-xs font-medium">তারিখ / Date</label>
                  <input type="date" required max={todayStr()} className="w-full border p-2 rounded" value={saleData.date} onChange={e => setSaleData({ ...saleData, date: e.target.value })} />
                  {!isEditDelivery && isOldDate(saleData.date) && <p className="text-xs bg-yellow-100 text-yellow-800 p-2 rounded mt-1">This is an old date, so stock will not be reduced.</p>}
                  {isEditDelivery && saleData.noStock && <p className="text-xs bg-yellow-100 text-yellow-800 p-2 rounded mt-1">This is an old entry, so stock will not change.</p>}
                </div>
                <div>
                  <label className="text-xs font-medium">প্রোডাক্ট খুঁজুন / Search Product</label>
                  {isEditDelivery ? (
                    <input readOnly className="w-full border p-2 rounded bg-gray-100 text-gray-600" value={saleData.productName} />
                  ) : (
                    <>
                      <input type="text" placeholder="Type name..." className="w-full border p-2 rounded mb-1" value={prodSearch} onChange={e => { setProdSearch(e.target.value); setShowList(true); setSaleData({ ...saleData, productId: "", productName: "" }); }} />
                      {showList && prodSearch && (
                        <div className="w-full max-h-52 overflow-y-auto border rounded bg-white">
                          {searchedProducts.map(p => (
                            <div key={p.id} onClick={() => { setSaleData({ ...saleData, productId: p.id, productName: p.productName, salePrice: p.salePrice ? String(p.salePrice) : "", costPrice: Number(p.costPrice || 0), amount: (p.salePrice && saleData.qty) ? String(Number(saleData.qty) * Number(p.salePrice)) : "" }); setProdSearch(p.productName); setShowList(false); }} className="p-2 text-xs border-b cursor-pointer hover:bg-blue-50 flex justify-between">
                              <div>
                                <p>{p.productName}</p>
                                {(p.size || p.color) && <p className="text-[10px] text-gray-400">{[p.size, p.color].filter(Boolean).join(" • ")}</p>}
                              </div>
                              <span className="text-gray-500 whitespace-nowrap ml-2">Stock: {Math.round(Number(p.stock || 0) * 100) / 100}</span>
                            </div>
                          ))}
                        </div>
                      )}
                      {saleData.productName && <p className="text-xs text-green-600 font-bold mt-1">Selected: {saleData.productName}</p>}
                    </>
                  )}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <div><label className="text-xs">Quantity (Qty)</label><input required type="number" step="any" className="w-full border p-2 rounded" value={saleData.qty} onChange={e => setSaleData({ ...saleData, qty: e.target.value, amount: String(Number(e.target.value || 0) * Number(saleData.salePrice || 0)) })} /></div>
                  <div>
                    <label className="text-xs">বিক্রির দাম / Sale Price (৳)</label>
                    <input required type="number" step="any" placeholder="Sale price" className="w-full border p-2 rounded" value={saleData.salePrice} onChange={e => setSaleData({ ...saleData, salePrice: e.target.value, amount: String(Number(saleData.qty || 0) * Number(e.target.value || 0)) })} />
                    {!isEditDelivery && saleData.productId && (
                      <p className={`text-[11px] mt-1 ${Number(saleData.salePrice) > 0 && Number(saleData.salePrice) < Number(saleData.costPrice) ? "text-red-600 font-bold" : "text-gray-500"}`}>
                        Cost price: ৳{saleData.costPrice}{Number(saleData.salePrice) > 0 && Number(saleData.salePrice) < Number(saleData.costPrice) ? " — Below cost price, you will lose money!" : ""}
                      </p>
                    )}
                  </div>
                </div>
                <div><label className="text-xs">Total Amount (৳)</label><input required type="number" step="any" className="w-full border p-2 rounded font-bold text-blue-600 text-lg" value={saleData.amount} onChange={e => setSaleData({ ...saleData, amount: e.target.value })} /></div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => { setShowSaleModal(false); setShowList(false); }} className="px-4 py-2 border rounded">বাতিল / Cancel</button>
                  <button type="submit" className="px-4 py-2 bg-blue-600 text-white rounded">সেভ করুন / Save</button>
                </div>
              </form>
            </div>
          </div>
        )}

        {/* */}
        {showPaymentModal && (
          <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
            <div className="bg-white p-5 rounded-xl w-full max-w-sm max-h-[90vh] overflow-y-auto">
              <h3 className="text-lg font-bold mb-2">{isEditPayment ? "Edit Payment Received" : "Receive Payment"}</h3>
              <div className="bg-green-50 text-green-800 text-sm font-bold p-2 rounded mb-3">
                Order: {activeOrder?.orderNo} | Style: {activeOrder?.styleNo || "-"}
                {payDue !== null && <p className="text-red-600 mt-1">Due for this order: ৳{payDue}</p>}
              </div>
              <form onSubmit={handlePaymentSave} className="space-y-3">
                <div><label className="text-xs font-medium">তারিখ / Date</label><input type="date" required max={todayStr()} className="w-full border p-2 rounded" value={paymentData.date} onChange={e => setPaymentData({ ...paymentData, date: e.target.value })} /></div>
                <div><label className="text-xs">টাকা / Amount Received (৳)</label><input required type="number" step="any" className="w-full border p-2 rounded text-lg font-bold text-green-600" value={paymentData.amount} onChange={e => setPaymentData({ ...paymentData, amount: e.target.value })} /></div>
                <div><label className="text-xs">Note (e.g. Cash, bKash, Cheque) - optional</label><input className="w-full border p-2 rounded" value={paymentData.note} onChange={e => setPaymentData({ ...paymentData, note: e.target.value })} /></div>
                <div className="flex justify-end gap-2 pt-2">
                  <button type="button" onClick={() => setShowPaymentModal(false)} className="px-4 py-2 border rounded">বাতিল / Cancel</button>
                  <button type="submit" className="px-4 py-2 bg-green-600 text-white rounded">সেভ করুন / Save</button>
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // ================= =================
  return (
    <div className="max-w-5xl mx-auto pb-10 px-2 md:px-0">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <button onClick={() => router.back()} className="bg-gray-100 p-2 rounded-lg"><ArrowLeft size={20} /></button>
          <h2 className="text-xl md:text-2xl font-bold text-brand-navy">Buyers ({shopParam || "All"})</h2>
        </div>
        <button onClick={() => { setBuyerFormData({ id: "", name: "", companyName: "", shop: shopParam }); setShowBuyerModal(true); }} className="bg-green-600 text-white px-3 py-2 rounded-lg text-sm flex items-center gap-1">
          <PlusCircle size={16} /> Add Buyer
        </button>
      </div>

      <div className="bg-white p-2 rounded-lg border flex items-center gap-2 w-full max-w-sm mb-4">
        <Search size={16} className="text-gray-400" />
        <input type="text" placeholder="Search Buyer / Company..." className="outline-none text-sm w-full" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {buyers.filter(b => ((b.name || "") + " " + (b.companyName || "")).toLowerCase().includes(searchTerm.toLowerCase())).map(buyer => (
          <div key={buyer.id} className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex justify-between items-center cursor-pointer hover:shadow-md transition" onClick={() => setSelectedBuyer(buyer)}>
            <div>
              <p className="font-bold text-brand-navy">{buyer.companyName}</p>
              <p className="text-xs text-gray-500 flex items-center gap-1 mt-1"><Building size={12} /> {buyer.name}</p>
            </div>
            <div className="flex gap-2">
              <button onClick={(e) => { e.stopPropagation(); setBuyerFormData(buyer); setShowBuyerModal(true); }} className="p-2 bg-blue-50 text-blue-600 rounded-lg"><Edit size={16} /> Edit</button>
              <button onClick={(e) => { e.stopPropagation(); handleDeleteBuyer(buyer); }} className="p-2 bg-red-50 text-red-600 rounded-lg"><Trash2 size={16} /></button>
            </div>
          </div>
        ))}
      </div>

      {showBuyerModal && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white p-5 rounded-xl w-full max-w-sm">
            <h3 className="text-lg font-bold mb-4">{buyerFormData.id ? "Edit Buyer" : "Add Buyer"}</h3>
            <form onSubmit={handleBuyerSave} className="space-y-3">
              <div><label className="text-xs">Company Name</label><input required className="w-full border p-2 rounded" value={buyerFormData.companyName} onChange={e => setBuyerFormData({ ...buyerFormData, companyName: e.target.value })} /></div>
              <div><label className="text-xs">পার্টির নাম / Buyer Name</label><input required className="w-full border p-2 rounded" value={buyerFormData.name} onChange={e => setBuyerFormData({ ...buyerFormData, name: e.target.value })} /></div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setShowBuyerModal(false)} className="px-4 py-2 border rounded">বাতিল / Cancel</button>
                <button type="submit" className="px-4 py-2 bg-brand-navy text-white rounded">সেভ করুন / Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function BuyerStatementPage() {
  return (
    <Suspense fallback={<div className="text-center py-10">Loading...</div>}>
      <BuyerStatementContent />
    </Suspense>
  );
}
