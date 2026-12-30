// Footer on every PDF page: company + developer credit
export function addPdfFooter(doc: any) {
  try {
    if ((doc as any).__footerDone) return;
    (doc as any).__footerDone = true;
    const pages = doc.getNumberOfPages();
    const w = doc.internal.pageSize.getWidth();
    const h = doc.internal.pageSize.getHeight();
    for (let i = 1; i <= pages; i++) {
      doc.setPage(i);
      doc.setFontSize(8);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(130, 130, 130);
      doc.text(
        `Jahid Accessories ${new Date().getFullYear()}  |  Developed by SourceAnCode (sourceancode.com)`,
        w / 2,
        h - 7,
        { align: "center" }
      );
    }
  } catch (e) {}
}
