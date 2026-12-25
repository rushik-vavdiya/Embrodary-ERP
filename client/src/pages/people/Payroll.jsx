import { useState } from "react";
import Button from "../../components/Button.jsx";
import { FormDrawer } from "../../components/ui/Form.jsx";
import ResourcePage from "../../components/ui/ResourcePage.jsx";
import { useErp } from "../../context/BusinessProvider.jsx";
import { salaries } from "../../resources/people.jsx";

export default function Payroll() {
  const { t, can, today } = useErp(), [run, setRun] = useState(() => new URLSearchParams(window.location.search).has("new") && can("payroll", "create"));
  return (
    <>
      <ResourcePage config={{ ...salaries, headerExtra: () => can("payroll", "create") && <Button size="sm" onClick={() => setRun(true)}>{t("Run a month")}</Button>, empty: { title: "No salaries yet", text: "Mark attendance, then run the month." } }} />
      {run && <FormDrawer title="Run a month" url="/hr/salaries/run" submit="Work out salaries" initial={{ month: today.slice(0, 7) }} onClose={() => setRun(false)} fields={[{ key: "month", label: "Month", type: "month", required: true, span: 6, hint: "Draft salaries are worked out from attendance, production and advances. Running again replaces drafts only." }]} />}
    </>
  );
}
