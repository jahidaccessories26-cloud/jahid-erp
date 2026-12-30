// @ts-nocheck
"use client";
import { useState, useEffect, Suspense } from "react";
import { db } from "../../lib/firebase";
import { addPdfFooter } from "../../lib/pdfFooter";
import { collection, onSnapshot, query, doc, updateDoc, deleteDoc, orderBy, addDoc, increment } from "firebase/firestore";
import { useSearchParams, useRouter } from "next/navigation";
import { Search, ArrowLeft, Download, Store, Edit, Trash2, PlusCircle } from "lucide-react";
import jsPDF from "jspdf";
import autoTable from "jspdf-autotable";

function SalesHistoryContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const shopName = searchParams.get("shop") || "";

  const [sales, setSales] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [shops, setShops] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  
  // 
  const [editingSale, setEditingSale] = useState<any>(null);
  const [editData, setEditData] = useState({ title: "", qty: 0, price: 0, amount: 0, productId: "", oldQty: 0 });

  // 
  const [showAddSale, setShowAddSale] = useState(false);
  const [newSaleData, setNewSaleData] = useState({ productId: "", productName: "", qty: "", salePrice: "", amount: "", costPrice: 0 });
  const [prodSearch, setProdSearch] = useState("");
  const [showList, setShowList] = useState(false);

  useEffect(() => {
    const unsubShops = onSnapshot(query(collection(db, "shops")), (snapshot) => {
      setShops(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });
    if (!shopName) return () => unsubShops();

    const unsubSales = onSnapshot(query(collection(db, "shop_statements"), orderBy("date", "desc")), (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setSales(data.filter(s => s.shop === shopName && s.type === 'Sale'));
    });

    const unsubProducts = onSnapshot(query(collection(db, "shop_inventories")), (snapshot) => {
      const data = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
      setProducts(data.filter(p => p.shop === shopName));
    });

    return () => { unsubShops(); unsubSales(); unsubProducts(); };
  }, [shopName]);

  // ✅ 
  useEffect(() => {
    const qty = Number(newSaleData.qty) || 0;
    const price = Number(newSaleData.salePrice) || 0;
    if (qty > 0 && price > 0) {
      setNewSaleData(prev => ({ ...prev, amount: (qty * price).toString() }));
    } else {
      setNewSaleData(prev => ({ ...prev, amount: "" }));
    }
  }, [newSaleData.qty, newSaleData.salePrice]);

  const filteredSales = sales.filter(s => (s.title || "").toLowerCase().includes(searchTerm.toLowerCase()));

  const todayStr = new Date().toISOString().split("T")[0];
  const todayTotal = sales.filter(s => s.date?.startsWith(todayStr)).reduce((sum, s) => sum + Number(s.amount || 0), 0);

  const handleSaveNewSale = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (!newSaleData.productId) return alert("First tap a product from the list. Then save.");
      const prod = products.find(p => p.id === newSaleData.productId);
      if (!prod || prod.stock < Number(newSaleData.qty)) return alert("Stock is less than this quantity. Write less quantity.");
      
      await updateDoc(doc(db, "shop_inventories", prod.id), { stock: increment(-Number(newSaleData.qty)) });
      await addDoc(collection(db, "shop_statements"), {
        shop: shopName, type: "Sale", productId: prod.id, costPrice: Number(prod.costPrice || 0), title: prod.productName, qty: Number(newSaleData.qty), price: Number(newSaleData.salePrice), amount: Number(newSaleData.amount), date: new Date().toISOString()
      });
      
      setShowAddSale(false); setNewSaleData({ productId: "", productName: "", qty: "", salePrice: "", amount: "", costPrice: 0 }); setProdSearch(""); setShowList(false);
      alert("Sale saved. Good!");
    } catch (error) { alert("Could not save. Check internet and try again."); }
  };

  // ( productId )
  const findProductId = (sale: any) => {
    if (sale.productId) return sale.productId;
    const matches = products.filter(p => p.productName === sale.title);
    return matches.length === 1 ? matches[0].id : "";
  };

  const openEdit = (sale: any) => {
    setEditingSale(sale);
    setEditData({ title: sale.title, qty: sale.qty, price: sale.price, amount: sale.amount, productId: findProductId(sale), oldQty: Number(sale.qty || 0) });
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const diff = Number(editData.qty) - Number(editData.oldQty);
      if (diff !== 0) {
        if (editData.productId) {
          const prod = products.find(p => p.id === editData.productId);
          if (diff > 0 && (!prod || prod.stock < diff)) return alert("Stock is less than this quantity. Write less quantity.");
          await updateDoc(doc(db, "shop_inventories", editData.productId), { stock: increment(-diff) });
        } else {
          if (!window.confirm("Product for this old sale was not found, so stock will not change. Update anyway?")) return;
        }
      }
      await updateDoc(doc(db, "shop_statements", editingSale.id), {
        title: editData.title, qty: Number(editData.qty), price: Number(editData.price), amount: Number(editData.amount),
        ...(editData.productId ? { productId: editData.productId } : {})
      });
      setEditingSale(null); alert("Updated!");
    } catch (error) { alert("Could not save. Check internet and try again."); }
  };

  const handleDelete = async (sale: any) => {
    const pid = findProductId(sale);
    const msg = pid
      ? "If you delete this sale, stock will come back. Are you sure?"
      : "Product for this old sale was not found, so stock will not come back. Delete anyway?";
    if (!window.confirm(msg)) return;
    try {
      if (pid) {
        await updateDoc(doc(db, "shop_inventories", pid), { stock: increment(Number(sale.qty || 0)) });
      }
      await deleteDoc(doc(db, "shop_statements", sale.id));
    } catch (error) { alert("Could not save. Check internet and try again."); }
  };

  const handleShare = () => {
    if (filteredSales.length === 0) return alert("No data!");
    const doc = new jsPDF();
    doc.text(`Sales History - ${shopName}`, 14, 15);
    const tableData = filteredSales.map(s => [new Date(s.date).toLocaleDateString(), s.title, s.qty || "-", s.price || "-", `৳${s.amount}`]);
    autoTable(doc, { head: [['Date', 'Product', 'Qty', 'Price', 'Total']], body: tableData, startY: 25 });
    addPdfFooter(doc);
    doc.save(`Sales_${Date.now()}.pdf`);
  };

  const searchedProducts = products.filter(p => (p.productName || "").toLowerCase().includes(prodSearch.toLowerCase())).slice(0, 8);
  // Big search on the page: type product name, tap product, sale form opens ready
  const pageProducts = searchTerm.trim()
    ? products.filter(p => (p.productName || "").toLowerCase().includes(searchTerm.trim().toLowerCase())).slice(0, 10)
    : [];
  const chooseProduct = (p: any) => {
    setNewSaleData({ productId: p.id, productName: p.productName, qty: "", salePrice: p.salePrice ? String(p.salePrice) : "", amount: "", costPrice: Number(p.costPrice || 0) });
    setProdSearch(p.productName);
    setShowList(false);
    setShowAddSale(true);
  };

  // Step 0: choose shop first (big buttons, no mistake)
  if (!shopName) {
    return (
      <div className="max-w-xl mx-auto pb-10 px-2">
        <h2 className="text-xl font-bold text-brand-navy mb-2">প্রোডাক্ট বিক্রি / Sell Product</h2>
        <p className="text-lg text-gray-600 mb-5">First, tap your shop:</p>
        <div className="space-y-3">
          {shops.map(s => (
            <button key={s.id} onClick={() => { try { localStorage.setItem("activeShop", s.name); } catch (e) {} router.push(`/sales?shop=${encodeURIComponent(s.name)}`); }}
              className="w-full bg-brand-navy text-white text-xl font-bold py-5 rounded-2xl flex items-center justify-center gap-3">
              <Store size={26} /> {s.name}
            </button>
          ))}
          {shops.length === 0 && <p className="text-lg text-gray-500 text-center py-6">Loading shops…</p>}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto pb-10 px-2 md:px-0">
      <div className="flex items-center gap-3 mb-4">
        <button onClick={() => router.back()} className="bg-gray-100 p-3 rounded-xl" aria-label="Back"><ArrowLeft size={24} /></button>
        <div>
          <h2 className="text-xl font-bold text-brand-navy leading-tight">প্রোডাক্ট বিক্রি / Sell Product</h2>
          <p className="text-base text-gray-500">{shopName}</p>
        </div>
      </div>

      {/* Step 1: type product name */}
      <div className="bg-white p-4 rounded-2xl border-2 border-[#C9A227] shadow-sm mb-4">
        <p className="text-lg font-bold text-brand-navy mb-2">1. Type product name</p>
        <div className="flex items-center gap-2 border-2 border-gray-300 rounded-xl px-3">
          <Search size={26} className="text-gray-400 shrink-0" />
          <input type="text" placeholder="Example: polish, button, zipper" className="outline-none text-base w-full py-2.5" value={searchTerm} onChange={e => setSearchTerm(e.target.value)} />
          {searchTerm && <button onClick={() => setSearchTerm("")} className="text-lg font-bold text-gray-400 px-2" aria-label="Clear">✕</button>}
        </div>
        {searchTerm.trim() && (
          <div className="mt-3 space-y-2">
            {pageProducts.length === 0 && (
              <p className="text-lg text-red-600 font-bold py-2">No product found in {shopName}. Check the name, or bring this product from Warehouse first.</p>
            )}
            {pageProducts.map(p => (
              <button key={p.id} onClick={() => chooseProduct(p)} className="w-full text-left bg-gray-50 hover:bg-green-50 border border-gray-200 rounded-xl px-4 py-4 flex justify-between items-center gap-3">
                <span>
                  <span className="block text-lg font-bold text-brand-navy">{p.productName}</span>
                  {(p.size || p.color) && <span className="block text-sm text-gray-500">{[p.size, p.color].filter(Boolean).join(" • ")}</span>}
                </span>
                <span className="text-right shrink-0">
                  <span className="block text-lg font-bold text-green-700">{p.salePrice ? `৳${p.salePrice}` : ""}</span>
                  <span className="block text-sm text-gray-500">Stock: {Math.round(Number(p.stock || 0) * 100) / 100}</span>
                </span>
              </button>
            ))}
            <p className="text-sm text-gray-500">2. Tap the product. Then write quantity and price.</p>
          </div>
        )}
      </div>

      <div className="flex gap-3 mb-4">
        <button onClick={() => setShowAddSale(true)} className="bg-blue-600 text-white px-4 py-4 rounded-2xl text-lg font-bold flex items-center gap-2 flex-1 justify-center"><PlusCircle size={24}/> Add Sale</button>
        <button onClick={handleShare} className="bg-brand-navy text-white px-4 py-4 rounded-2xl text-lg font-bold flex items-center gap-2"><Download size={24}/> PDF</button>
      </div>

      <div className="bg-green-100 text-green-800 p-3 rounded-xl mb-4 font-bold border border-green-300 text-base">
        Today's Sales ({shopName}): ৳{todayTotal}
      </div>
      <h3 className="text-base font-bold text-brand-navy mb-3">বিক্রির তালিকা / Sales List</h3>

      {/* */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
        <div className="md:hidden p-3 space-y-3 bg-gray-50">
          {filteredSales.length === 0 && <p className="text-center py-4 text-gray-500">No transactions.</p>}
          {filteredSales.map(sale => (
            <div key={sale.id} className="bg-white p-3 rounded-lg border shadow-sm">
              <div className="flex justify-between items-start border-b pb-2 mb-2">
                <div>
                  <p className="font-bold text-brand-navy">{sale.title}</p>
                  <p className="text-[11px] text-gray-500">{new Date(sale.date).toLocaleDateString()}</p>
                </div>
                <p className="font-bold text-green-600">৳{sale.amount}</p>
              </div>
              <div className="flex justify-between items-center text-xs">
                <span className="text-gray-500">Qty: {sale.qty || "-"} | Price: ৳{sale.price || "-"}</span>
                <div className="flex gap-2">
                  <button onClick={() => openEdit(sale)} className="p-1.5 text-blue-600 bg-blue-50 rounded"><Edit size={14}/> Edit</button>
                  <button onClick={() => handleDelete(sale)} className="p-1.5 text-red-600 bg-red-50 rounded"><Trash2 size={14}/></button>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* */}
        <table className="w-full text-left text-sm hidden md:table">
          <thead className="bg-brand-navy text-white">
            <tr><th className="px-3 py-3">তারিখ / Date</th><th className="px-3 py-3">প্রোডাক্ট / Product</th><th className="px-3 py-3 text-center">পরিমাণ / Qty</th><th className="px-3 py-3 text-right">দাম / Price</th><th className="px-3 py-3 text-right">মোট / Total</th><th className="px-3 py-3 text-center">কাজ / Action</th></tr>
          </thead>
          <tbody>
            {filteredSales.length === 0 && <tr><td colSpan={6} className="text-center py-4 text-gray-500">No transactions.</td></tr>}
            {filteredSales.map(sale => (
              <tr key={sale.id} className="border-b last:border-0 hover:bg-gray-50">
                <td className="px-3 py-3">{new Date(sale.date).toLocaleDateString()}</td>
                <td className="px-3 py-3 font-medium text-brand-navy">{sale.title}</td>
                <td className="px-3 py-3 text-center">{sale.qty || "-"}</td>
                <td className="px-3 py-3 text-right">৳{sale.price || "-"}</td>
                <td className="px-3 py-3 text-right font-bold text-green-600">৳{sale.amount}</td>
                <td className="px-3 py-3 flex justify-center gap-2">
                  <button onClick={() => openEdit(sale)} className="p-1 text-blue-600 bg-blue-50 rounded"><Edit size={14}/> Edit</button>
                  <button onClick={() => handleDelete(sale)} className="p-1 text-red-600 bg-red-50 rounded"><Trash2 size={14}/></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* */}
      {showAddSale && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white p-5 rounded-xl w-full max-w-sm max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-bold mb-1">বিক্রি যোগ করুন / Add Sale</h3><p className="text-base text-gray-500 mb-4">Write quantity and price. Then tap Save Sale.</p>
            <form onSubmit={handleSaveNewSale} className="space-y-3">
              <div>
                <label className="text-base font-bold text-gray-700">দোকান / Shop</label>
                <div className="w-full border p-2 rounded bg-gray-50 text-brand-navy font-medium">{shopName}</div>
              </div>
              <div>
                <label className="text-base font-bold text-gray-700">প্রোডাক্ট খুঁজুন / Search Product</label>
                <input type="text" placeholder="Type name..." className="w-full border p-2.5 rounded-lg mb-1 text-base" value={prodSearch} onChange={e => { setProdSearch(e.target.value); setShowList(true); setNewSaleData({...newSaleData, productId: "", productName: ""}); }} />
                {showList && prodSearch && (
                  <div className="w-full max-h-52 overflow-y-auto border rounded bg-white">
                    {searchedProducts.map(p => (
                      <div key={p.id} onClick={() => { setNewSaleData({...newSaleData, productId: p.id, productName: p.productName, salePrice: p.salePrice ? String(p.salePrice) : "", costPrice: Number(p.costPrice || 0)}); setProdSearch(p.productName); setShowList(false); }} className="p-3 text-base border-b cursor-pointer hover:bg-blue-50 flex justify-between">
                        <div>
                          <p>{p.productName}</p>
                          {(p.size || p.color) && <p className="text-[10px] text-gray-400">{[p.size, p.color].filter(Boolean).join(" • ")}</p>}
                        </div>
                        <span className="text-gray-500 whitespace-nowrap ml-2">Stock: {Math.round(Number(p.stock || 0) * 100) / 100}</span>
                      </div>
                    ))}
                  </div>
                )}
                {newSaleData.productName && <p className="text-xs text-green-600 font-bold mt-1">Selected: {newSaleData.productName}</p>}
              </div>
              
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-base font-bold text-gray-700">পরিমাণ / Quantity</label>
                  <input required type="number" step="any" className="w-full border p-2.5 rounded-lg text-base" value={newSaleData.qty} onChange={e => setNewSaleData({...newSaleData, qty: e.target.value})} />
                </div>
                <div>
                  <label className="text-base font-bold text-gray-700">বিক্রির দাম / Sale Price (৳)</label>
                  <input required type="number" step="any" placeholder="Sale price" className="w-full border p-2.5 rounded-lg text-base" value={newSaleData.salePrice} onChange={e => setNewSaleData({...newSaleData, salePrice: e.target.value})} />
                  {newSaleData.productId && (
                    <p className={`text-[11px] mt-1 ${Number(newSaleData.salePrice) > 0 && Number(newSaleData.salePrice) < Number(newSaleData.costPrice) ? "text-red-600 font-bold" : "text-gray-500"}`}>
                      Cost price: ৳{newSaleData.costPrice}{Number(newSaleData.salePrice) > 0 && Number(newSaleData.salePrice) < Number(newSaleData.costPrice) ? " — Below cost price, you will lose money!" : ""}
                    </p>
                  )}
                </div>
              </div>
              <div>
                <label className="text-base font-bold text-gray-700">Total Amount (৳)</label>
                <input required type="number" className="w-full border p-2.5 rounded-lg font-bold text-green-600 text-base bg-green-50" value={newSaleData.amount} readOnly />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => { setShowAddSale(false); setShowList(false); }} className="px-4 py-2.5 border rounded-lg text-base font-bold whitespace-nowrap">বাতিল / Cancel</button>
                <button type="submit" className="px-4 py-2.5 bg-green-600 text-white rounded-lg text-base font-bold flex-1 whitespace-nowrap">সেভ / Save Sale</button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* */}
      {editingSale && (
        <div className="fixed inset-0 bg-black/60 flex items-center justify-center z-50 p-4">
          <div className="bg-white p-5 rounded-xl w-full max-w-sm">
            <h3 className="text-lg font-bold mb-4">বিক্রি ঠিক করুন / Edit Sale</h3>
            <form onSubmit={handleUpdate} className="space-y-3">
              <div><label className="text-xs">প্রোডাক্ট / Product</label><input readOnly className="w-full border p-2 rounded bg-gray-100 text-gray-600" value={editData.title} /></div>
              <div className="grid grid-cols-2 gap-2">
                <div><label className="text-xs">পরিমাণ / Quantity</label><input required type="number" step="any" className="w-full border p-2 rounded" value={editData.qty} onChange={e => setEditData({...editData, qty: Number(e.target.value), amount: Number(e.target.value) * Number(editData.price || 0)})} /></div>
                <div><label className="text-xs">বিক্রির দাম / Sale Price</label><input required type="number" step="any" className="w-full border p-2 rounded" value={editData.price} onChange={e => setEditData({...editData, price: Number(e.target.value), amount: Number(editData.qty || 0) * Number(e.target.value)})} /></div>
              </div>
              <div><label className="text-xs">মোট টাকা / Total Amount</label><input required type="number" step="any" className="w-full border p-2 rounded font-bold text-green-600" value={editData.amount} onChange={e => setEditData({...editData, amount: Number(e.target.value)})} /></div>
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" onClick={() => setEditingSale(null)} className="px-4 py-2 border rounded">বাতিল / Cancel</button>
                <button type="submit" className="px-4 py-2 bg-brand-navy text-white rounded">সেভ করুন / Save</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function SalesPage() {
  return (
    <Suspense fallback={<div className="text-center py-10">Loading...</div>}>
      <SalesHistoryContent />
    </Suspense>
  );
}
