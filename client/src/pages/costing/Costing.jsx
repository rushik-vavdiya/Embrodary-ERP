import { useNavigate } from "react-router-dom";
import { Plus } from "lucide-react";
import Button from "../../components/Button.jsx";
import ResourcePage from "../../components/ui/ResourcePage.jsx";
import { useErp } from "../../context/BusinessProvider.jsx";

const config = {
  title: "Costing", subtitle: "Work out the cost per piece before you quote, and keep the calculation", url: "/costing", module: "costing", archive: true, dates: true, timeline: false, link: (r) => `/costing/${r._id}`,
  columns: [{ key: "name", label: "Name", sort: true }, { key: "day", label: "Date", type: "date", sort: true }, { key: "partyId.name", label: "Customer" }, { key: "designId.name", label: "Design" }, { key: "input.qty", label: "Quantity", type: "number" }, { key: "perPiece", label: "Cost per piece", type: "money" }, { key: "total", label: "Total cost", type: "money", sort: true }],
  filters: [{ key: "partyId", label: "Customer", type: "pick", source: "party" }],
};
export default function Costing() {
  const { t, can } = useErp(), navigate = useNavigate();
  return <ResourcePage config={{ ...config, headerExtra: () => can("costing", "create") && <Button size="sm" onClick={() => navigate("/costing/new")}><Plus className="size-4" />{t("New cost sheet")}</Button> }} />;
}
