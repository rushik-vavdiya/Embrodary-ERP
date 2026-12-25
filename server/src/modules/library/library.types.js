// What each library list stores. The client builds its forms from this description.
const n = (key, label, unit) => ({ key, label, type: "number", unit });
const m = (key, label) => ({ key, label, type: "money" });
const s = (key, label) => ({ key, label, type: "text" });
const o = (key, label, options) => ({ key, label, type: "select", options });
const l = (key, label, from) => ({ key, label, type: "library", from });
const STITCHES = ["running", "triple", "zigzag", "satin", "tatami", "motif", "contour", "radial", "applique", "sequin", "cording"];
const UNDERLAY = ["none", "centre", "edge", "zigzag", "fill"];

export const LIBRARY_TYPES = {
  machine_type: { label: "Machine types", fields: [n("heads", "Usual heads"), n("needles", "Needles per head"), n("maxRpm", "Maximum RPM"), n("safeRpm", "Safe RPM"), n("headSpacing", "Head spacing", "mm")] },
  attachment: { label: "Attachments", fields: [s("purpose", "Purpose"), n("maxRpm", "Maximum RPM")] },
  frame: { label: "Frames and hoops", fields: [n("width", "Width", "mm"), n("height", "Height", "mm"), o("shape", "Shape", ["rectangle", "round", "oval", "cap", "border"]), n("usableWidth", "Usable width", "mm"), n("usableHeight", "Usable height", "mm")] },
  needle: { label: "Needles", fields: [s("brand", "Brand"), s("system", "System"), s("size", "Size"), o("point", "Point type", ["sharp", "ballpoint", "light_ballpoint", "wedge"]), n("life", "Expected life (stitches)"), m("cost", "Cost")] },
  thread: { label: "Threads", fields: [o("material", "Material", ["viscose_rayon", "polyester", "cotton", "silk", "zari", "metallic", "nylon"]), s("brand", "Brand"), s("shade", "Shade code"), { key: "hex", label: "Colour", type: "color" }, s("weight", "Weight"), n("coneLength", "Cone length", "m"), m("conePrice", "Cone price")] },
  bobbin: { label: "Bobbins", fields: [s("material", "Material"), s("weight", "Weight"), n("length", "Length", "m"), m("cost", "Cost")] },
  backing: { label: "Backing and topping", fields: [o("kind", "Kind", ["cut_away", "tear_away", "water_soluble", "heat_away", "topping"]), n("weight", "Weight", "gsm"), m("cost", "Cost per metre"), s("fabrics", "Recommended fabrics")] },
  sequin: { label: "Sequins", fields: [s("shape", "Shape"), n("size", "Size", "mm"), { key: "hex", label: "Colour", type: "color" }, n("pack", "Pack quantity"), m("cost", "Pack cost")] },
  bead: { label: "Beads", fields: [s("shape", "Shape"), n("size", "Size", "mm"), { key: "hex", label: "Colour", type: "color" }, n("pack", "Pack quantity"), m("cost", "Pack cost")] },
  cord: { label: "Cord and dori", fields: [n("size", "Thickness", "mm"), { key: "hex", label: "Colour", type: "color" }, n("length", "Length", "m"), m("cost", "Cost")] },
  fabric: { label: "Fabrics", fields: [n("density", "Density", "mm"), o("underlay", "Underlay", UNDERLAY), n("pull", "Pull compensation", "mm"), n("rpm", "Speed", "RPM"), l("needle", "Needle", "needle"), l("backing", "Backing", "backing")] },
  stitch_preset: { label: "Stitch presets", fields: [l("fabric", "Fabric", "fabric"), o("stitch", "Stitch type", STITCHES), n("length", "Stitch length", "mm"), n("density", "Density", "mm"), n("angle", "Angle", "°"), n("width", "Width", "mm"), o("underlay", "Underlay", UNDERLAY), n("pull", "Pull compensation", "mm"), { key: "tieIn", label: "Tie-in", type: "boolean" }, { key: "tieOff", label: "Tie-off", type: "boolean" }] },
  product_type: { label: "Product types", fields: [s("parts", "Parts"), n("metres", "Fabric per piece", "m"), s("hsn", "HSN / SAC")] },
  work_type: { label: "Work types", fields: [s("process", "Processes")] },
  defect: { label: "Defect types", fields: [o("severity", "Severity", ["minor", "major", "critical"]), o("responsibility", "Usual responsibility", ["operator", "machine", "material", "design", "customer"])] },
  downtime: { label: "Downtime reasons", fields: [o("status", "Machine status", ["idle", "setup", "thread_change", "design_change", "maintenance", "breakdown", "offline"]), { key: "planned", label: "Planned stop", type: "boolean" }] },
  unit: { label: "Units", fields: [o("dimension", "Measures", ["length", "count", "weight", "time"]), n("factor", "Equals base units"), s("base", "Base unit")] },
  tax_rate: { label: "Tax rates", fields: [n("rate", "Rate", "%"), s("hsn", "HSN / SAC")] },
  expense_category: { label: "Expense categories", fields: [o("group", "Shown in profit report as", ["direct", "operating", "finance", "tax"])] },
};
