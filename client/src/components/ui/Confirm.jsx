import { useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import Modal from "../Modal.jsx";
import Button from "../Button.jsx";

let open = null;
// const reason = await confirm({ title, text, reason: true })  ->  false, true, or the text typed
export const confirm = (options) => new Promise((resolve) => (open ? open({ ...options, resolve }) : resolve(false)));

export function ConfirmHost() {
  const { t } = useTranslation(), [ask, setAsk] = useState(null), [reason, setReason] = useState("");
  useEffect(() => { open = (o) => { setReason(""); setAsk(o); }; return () => { open = null; }; }, []);
  if (!ask) return null;
  const done = (v) => { ask.resolve(v); setAsk(null); }, need = ask.reason || ask.typed;
  const ready = !need || (ask.typed ? reason === ask.typed : reason.trim().length >= 3);
  return (
    <Modal open onClose={() => done(false)} labelledBy="confirm-title">
      <form onSubmit={(e) => { e.preventDefault(); if (ready) done(need ? reason.trim() : true); }}>
        <h2 id="confirm-title" className="pr-6 text-lg font-semibold text-stone-900">{t(ask.title, ask.params)}</h2>
        {ask.text && <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-stone-600">{t(ask.text, ask.params)}</p>}
        {need && (
          <label className="mt-4 block text-[13px] font-medium text-stone-700">
            {ask.typed ? t("Type {{text}} to confirm", { text: ask.typed }) : t("Reason")}
            <input className="control mt-1.5" value={reason} onChange={(e) => setReason(e.target.value)} />
          </label>
        )}
        <div className="mt-6 flex justify-end gap-2">
          <Button variant="secondary" onClick={() => done(false)}>{t("Cancel")}</Button>
          <Button type="submit" variant={ask.danger === false ? "primary" : "danger"} disabled={!ready}>{t(ask.action || "Confirm")}</Button>
        </div>
      </form>
    </Modal>
  );
}
