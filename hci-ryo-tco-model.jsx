import { useState, useMemo } from "react";

// ── Utility ──────────────────────────────────────────────────────────────────
const fmt = (n) =>
  n < 0
    ? `-$${Math.abs(Math.round(n)).toLocaleString()}`
    : `$${Math.round(n).toLocaleString()}`;
const pct = (n) => `${n > 0 ? "+" : ""}${n.toFixed(1)}%`;

// ── Default inputs ────────────────────────────────────────────────────────────
const DEFAULTS = {
  // ── Fusion HCI Hardware / Appliance ──
  fusionNodes: 6,
  fusionCoresPerNode: 64,
  fusionRAMPerNode: 512,
  fusionNVMePerNode: 7.68, // TB
  fusionNVMeCount: 4,
  fusionNetworkPortSpeed: 25, // Gbps
  fusionAppliancePrice: 850000, // All-in HW+SW+Support (5 yr)
  fusionSupportIncluded: true, // already in price

  // ── BYO Compute ──
  byoServerUnitCost: 28000,
  byoServersNeeded: 6, // auto-derived but editable
  byoServerWarranty3yr: 3200, // per server per year
  byoServerWarrantyExtYr4: 3800,
  byoServerWarrantyExtYr5: 4200,

  // ── BYO Networking ──
  byoTopOfRackSwitch25G: 18000, // per switch
  byoSwitchCount: 2,
  byoSwitchSupport3yr: 2200, // per switch per year
  byoSwitchSupportExtYr4: 2600,
  byoSwitchSupportExtYr5: 2900,
  byoCablesCost: 4500,

  // ── BYO Storage (external SAN/NAS if needed) ──
  byoExternalStorageNeeded: false,
  byoExternalStorageCost: 120000,
  byoExternalStorageSupport: 18000, // per year

  // ── OpenShift (shared cost — both solutions run baremetal OCP) ──
  ocpSubsPerNode: 11500, // per node per year (OCP baremetal sub) — applies to BOTH

  // ── Fusion HCI Software (included in appliance — separate from OCP) ──
  fusionHCISwAnnual: 0,       // Fusion HCI SW: included in appliance price (set to 0; shown as $0 annual)
  fusionHCIMgmtSwAnnual: 0,   // HCI Management SW: included in appliance price

  // ── BYO Software (must be procured separately) ──
  byoFusionDataServicesSub: 95000, // Fusion Data Services SW — annual sub (BYO only)
  byoHCIManagementSW: 18000,       // HCI Management SW (Ceph/Portworx/etc) — annual sub (BYO only)

  // ── BYO Deployment / Professional Services ──
  fusionDeployDays: 3, // vendor-led, fixed
  fusionDeployDayRate: 2500,
  byoDeployDays: 45, // internal + PS
  byoPSDayRate: 2200,
  byoInternalDeployEngineers: 2,
  byoInternalDailyRate: 800,

  // ── Operations / Labor ──
  fusionFTEAdmin: 0.25, // FTE equivalent for appliance
  byoFTEAdmin: 1.25, // FTE equivalent for BYO stack
  avgFTEFullLoadedCost: 165000, // per year

  // ── Time to Value ──
  fusionTTVWeeks: 3,
  byoTTVWeeks: 20,
  weeklyBusinessValue: 35000, // value of each week earlier in production

  // ── Facilities / Power ──
  fusionRackUnitsPerNode: 2,
  byoRackUnitsPerNode: 2,
  rackUnitMonthCost: 75, // per RU per month (colo/DC)
  powerKWPerNode: 0.55,
  powerCostPerKWH: 0.11,
  hoursPerYear: 8760,

  // ── Risk / Downtime ──
  fusionAnnualDowntimeHours: 2,
  byoAnnualDowntimeHours: 18,
  downtimeCostPerHour: 12000,

  // ── Refresh / Disposal ──
  hardwareDisposalCost: 3500,

  // ── Model config ──
  years: 5,
  discountRate: 8, // % for NPV
};

// ── Cost engine ───────────────────────────────────────────────────────────────
function computeTCO(inp) {
  const Y = inp.years;
  const disc = inp.discountRate / 100;

  // Helper: PV of annual cost
  const pv = (annualCost) => {
    let total = 0;
    for (let y = 1; y <= Y; y++) total += annualCost / Math.pow(1 + disc, y);
    return total;
  };

  // ─── FUSION HCI ─────────────────────────────────────────
  const fus = {};

  // HW + Fusion HCI SW + HCI Mgmt SW + Support: all-in appliance price (Year 0)
  // Note: OCP subscriptions are NOT included — procured separately by customer
  fus.hardwareSW = inp.fusionAppliancePrice;
  fus.support = 0; // included in appliance price

  // OCP subscriptions — shared cost applies to both solutions
  fus.ocpSubAnnual = inp.fusionNodes * inp.ocpSubsPerNode;
  fus.ocpSubPV = pv(fus.ocpSubAnnual);

  // Fusion HCI SW + HCI Mgmt SW — included in appliance (shown as $0 annual OPEX)
  fus.fusionHCISwAnnual = inp.fusionHCISwAnnual;       // 0 — in appliance
  fus.hciMgmtSwAnnual = inp.fusionHCIMgmtSwAnnual;     // 0 — in appliance
  fus.swPV = pv(fus.fusionHCISwAnnual + fus.hciMgmtSwAnnual); // $0

  // Deployment (vendor-led)
  fus.deployment =
    inp.fusionDeployDays * inp.fusionDeployDayRate +
    inp.byoInternalDailyRate * 3; // minimal internal coord

  // Operations labor
  fus.laborAnnual = inp.fusionFTEAdmin * inp.avgFTEFullLoadedCost;
  fus.laborPV = pv(fus.laborAnnual);

  // Facilities / Power
  const fusRU = inp.fusionNodes * inp.fusionRackUnitsPerNode;
  fus.facilityAnnual = fusRU * inp.rackUnitMonthCost * 12;
  fus.powerAnnual =
    inp.fusionNodes *
    inp.powerKWPerNode *
    inp.hoursPerYear *
    inp.powerCostPerKWH;
  fus.facilityPV = pv(fus.facilityAnnual + fus.powerAnnual);

  // Downtime risk
  fus.downtimeAnnual =
    inp.fusionAnnualDowntimeHours * inp.downtimeCostPerHour;
  fus.downtimePV = pv(fus.downtimeAnnual);

  // Training (minimal - turnkey)
  fus.training = 4000;

  // Disposal
  fus.disposal = inp.hardwareDisposalCost * inp.fusionNodes;

  fus.total =
    fus.hardwareSW +    // includes Fusion HCI SW + HCI Mgmt SW
    fus.ocpSubPV +      // OCP subs — not in appliance, shared cost
    // fus.swPV = $0 (Fusion HCI SW + HCI Mgmt SW included in appliance price)
    fus.deployment +
    fus.laborPV +
    fus.facilityPV +
    fus.downtimePV +
    fus.training +
    fus.disposal;

  // Time-to-value opportunity cost
  fus.ttvOpportunityCost = 0; // baseline (faster)

  // ─── BYO ────────────────────────────────────────────────
  const byo = {};
  const nodes = inp.byoServersNeeded;

  // Servers (Year 0)
  byo.servers = nodes * inp.byoServerUnitCost;

  // Server support: 3yr bundled-like, ext yr4+yr5
  const serverSupportBase =
    nodes * inp.byoServerWarranty3yr * Math.min(Y, 3);
  const serverSupportExt =
    Y >= 4 ? nodes * inp.byoServerWarrantyExtYr4 : 0;
  const serverSupportExt2 =
    Y >= 5 ? nodes * inp.byoServerWarrantyExtYr5 : 0;
  byo.serverSupport = serverSupportBase + serverSupportExt + serverSupportExt2;

  // Networking (Year 0)
  byo.networking =
    inp.byoSwitchCount * inp.byoTopOfRackSwitch25G + inp.byCablesCost || 
    inp.byoSwitchCount * inp.byoTopOfRackSwitch25G + inp.byoCablesCost;
  const switchSupportBase =
    inp.byoSwitchCount * inp.byoSwitchSupport3yr * Math.min(Y, 3);
  const switchSupportExt =
    Y >= 4 ? inp.byoSwitchCount * inp.byoSwitchSupportExtYr4 : 0;
  const switchSupportExt2 =
    Y >= 5 ? inp.byoSwitchCount * inp.byoSwitchSupportExtYr5 : 0;
  byo.switchSupport =
    switchSupportBase + switchSupportExt + switchSupportExt2;

  // External storage
  byo.externalStorage = inp.byoExternalStorageNeeded
    ? inp.byoExternalStorageCost
    : 0;
  byo.externalStorageSupportPV = inp.byoExternalStorageNeeded
    ? pv(inp.byoExternalStorageSupport)
    : 0;

  // Software subscriptions (annual) — BYO must procure all separately
  byo.ocpSubAnnual = nodes * inp.ocpSubsPerNode;          // OCP — shared cost, same rate
  byo.fusionDataSvcAnnual = inp.byoFusionDataServicesSub; // Fusion Data Services SW — BYO only
  byo.hciMgmtSwAnnual = inp.byoHCIManagementSW;           // HCI Mgmt SW — BYO only
  byo.swTotalAnnual = byo.ocpSubAnnual + byo.fusionDataSvcAnnual + byo.hciMgmtSwAnnual;
  byo.ocpSubPV = pv(byo.ocpSubAnnual);
  byo.byoOnlySwAnnual = byo.fusionDataSvcAnnual + byo.hciMgmtSwAnnual;
  byo.byoOnlySwPV = pv(byo.byoOnlySwAnnual);
  byo.swPV = pv(byo.swTotalAnnual);

  // Deployment (PS + internal)
  byo.deployment =
    inp.byoDeployDays * inp.byoPSDayRate +
    inp.byoDeployDays *
      inp.byoInternalDeployEngineers *
      inp.byoInternalDailyRate;

  // Operations labor
  byo.laborAnnual = inp.byoFTEAdmin * inp.avgFTEFullLoadedCost;
  byo.laborPV = pv(byo.laborAnnual);

  // Facilities / Power
  const byoRU = nodes * inp.byoRackUnitsPerNode;
  byo.facilityAnnual = byoRU * inp.rackUnitMonthCost * 12;
  byo.powerAnnual =
    nodes * inp.powerKWPerNode * inp.hoursPerYear * inp.powerCostPerKWH;
  byo.facilityPV = pv(byo.facilityAnnual + byo.powerAnnual);

  // Downtime risk
  byo.downtimeAnnual =
    inp.byoAnnualDowntimeHours * inp.downtimeCostPerHour;
  byo.downtimePV = pv(byo.downtimeAnnual);

  // Training (more complex BYO stack)
  byo.training = 22000;

  // Integration / validation testing labor (BYO unique)
  byo.integrationLabor = 35000;

  // Disposal
  byo.disposal = inp.hardwareDisposalCost * nodes;

  byo.total =
    byo.servers +
    byo.serverSupport +
    byo.networking +
    byo.switchSupport +
    byo.externalStorage +
    byo.externalStorageSupportPV +
    byo.ocpSubPV +
    byo.byoOnlySwPV +
    byo.deployment +
    byo.laborPV +
    byo.facilityPV +
    byo.downtimePV +
    byo.training +
    byo.integrationLabor +
    byo.disposal;

  // Time-to-value opportunity cost (BYO is slower)
  const ttvDelta = inp.byoTTVWeeks - inp.fusionTTVWeeks;
  byo.ttvOpportunityCost = ttvDelta * inp.weeklyBusinessValue;
  byo.total += byo.ttvOpportunityCost;
  fus.total += fus.ttvOpportunityCost; // 0

  return { fus, byo };
}

// ── CHART: simple SVG bar / timeline ──────────────────────────────────────────
function BarChart({ data }) {
  const max = Math.max(...data.map((d) => d.value));
  return (
    <div className="bar-chart">
      {data.map((d, i) => (
        <div key={i} className="bar-row">
          <div className="bar-label">{d.label}</div>
          <div className="bar-track">
            <div
              className={`bar-fill ${d.type}`}
              style={{ width: `${(d.value / max) * 100}%` }}
            />
            <span className="bar-value">{fmt(d.value)}</span>
          </div>
        </div>
      ))}
    </div>
  );
}

function WaterfallRow({ label, fusion, byo, highlight }) {
  const delta = byo - fusion;
  const isSavings = delta > 0;
  return (
    <tr className={highlight ? "highlight-row" : ""}>
      <td>{label}</td>
      <td className="num">{fmt(fusion)}</td>
      <td className="num">{fmt(byo)}</td>
      <td className={`num delta ${isSavings ? "green" : delta < 0 ? "red" : ""}`}>
        {delta !== 0 ? fmt(delta) : "—"}
      </td>
    </tr>
  );
}

function NumberInput({ label, value, onChange, prefix = "$", suffix = "", tooltip }) {
  return (
    <div className="input-group" title={tooltip || ""}>
      <label>{label}</label>
      <div className="input-wrap">
        {prefix && <span className="prefix">{prefix}</span>}
        <input
          type="number"
          value={value}
          onChange={(e) => onChange(Number(e.target.value))}
        />
        {suffix && <span className="suffix">{suffix}</span>}
      </div>
    </div>
  );
}

function Toggle({ label, value, onChange, tooltip }) {
  return (
    <div className="input-group" title={tooltip || ""}>
      <label>{label}</label>
      <button
        className={`toggle-btn ${value ? "on" : "off"}`}
        onClick={() => onChange(!value)}
      >
        {value ? "Yes" : "No"}
      </button>
    </div>
  );
}

// ── MAIN APP ─────────────────────────────────────────────────────────────────
export default function App() {
  const [inp, setInp] = useState(DEFAULTS);
  const [activeTab, setActiveTab] = useState("summary");
  const [activeInputSection, setActiveInputSection] = useState("fusion");

  const set = (key) => (val) => setInp((p) => ({ ...p, [key]: val }));

  const { fus, byo } = useMemo(() => computeTCO(inp), [inp]);

  const savings = byo.total - fus.total;
  const savingsPct = ((savings / byo.total) * 100).toFixed(1);
  const ttvDelta = inp.byoTTVWeeks - inp.fusionTTVWeeks;

  const pvShared = (annualCost) => {
    let t = 0;
    for (let y = 1; y <= inp.years; y++) t += annualCost / Math.pow(1 + inp.discountRate / 100, y);
    return t;
  };

  const breakdownData = [
    { label: "HW / Appliance (incl. Fusion HCI SW)", fusion: fus.hardwareSW, byo: byo.servers + byo.externalStorage },
    { label: "OCP Subscriptions (PV) — both", fusion: fus.ocpSubPV, byo: byo.ocpSubPV },
    { label: "Fusion Data Services SW (PV)", fusion: 0, byo: pvShared(byo.fusionDataSvcAnnual) },
    { label: "Infrastructure Mgmt SW (PV) — BYO only", fusion: 0, byo: pvShared(byo.hciMgmtSwAnnual) },
    { label: "Support / Warranty (5yr)", fusion: fus.support, byo: byo.serverSupport + byo.switchSupport + byo.externalStorageSupportPV },
    { label: "Networking", fusion: 0, byo: byo.networking },
    { label: "Deployment / PS", fusion: fus.deployment, byo: byo.deployment },
    { label: "Operations Labor (PV)", fusion: fus.laborPV, byo: byo.laborPV },
    { label: "Facilities & Power (PV)", fusion: fus.facilityPV, byo: byo.facilityPV },
    { label: "Downtime Risk (PV)", fusion: fus.downtimePV, byo: byo.downtimePV },
    { label: "Training", fusion: fus.training, byo: byo.training },
    { label: "Integration & Validation", fusion: 0, byo: byo.integrationLabor },
    { label: "Time-to-Value Cost", fusion: fus.ttvOpportunityCost, byo: byo.ttvOpportunityCost },
    { label: "Disposal", fusion: fus.disposal, byo: byo.disposal },
  ];

  const fusionBarData = breakdownData
    .filter((d) => d.fusion > 0)
    .map((d) => ({ label: d.label, value: d.fusion, type: "fusion" }))
    .sort((a, b) => b.value - a.value);

  const byoBarData = breakdownData
    .filter((d) => d.byo > 0)
    .map((d) => ({ label: d.label, value: d.byo, type: "byo" }))
    .sort((a, b) => b.value - a.value);

  // Year-by-year cumulative
  const yearlyData = useMemo(() => {
    const rows = [];
    let fusAccum = fus.hardwareSW + fus.deployment + fus.training;
    let byoAccum =
      byo.servers +
      byo.networking +
      byo.externalStorage +
      byo.deployment +
      byo.training +
      byo.integrationLabor;

    rows.push({ year: 0, fusion: fusAccum, byo: byoAccum });

    const fusByo_annual =
      fus.ocpSubAnnual +
      fus.laborAnnual +
      fus.facilityAnnual +
      fus.powerAnnual +
      fus.downtimeAnnual;
    const byoAnnual =
      byo.laborAnnual +
      byo.facilityAnnual +
      byo.powerAnnual +
      byo.downtimeAnnual +
      byo.swTotalAnnual;

    for (let y = 1; y <= inp.years; y++) {
      // Support: BYO lumpy (yr 1-3 base, yr4, yr5)
      let byoSuppThisYear = byo.serverSupport / Math.min(inp.years, 3);
      if (y === 4) byoSuppThisYear = inp.byoServersNeeded * inp.byoServerWarrantyExtYr4 + inp.byoSwitchCount * inp.byoSwitchSupportExtYr4;
      if (y === 5) byoSuppThisYear = inp.byoServersNeeded * inp.byoServerWarrantyExtYr5 + inp.byoSwitchCount * inp.byoSwitchSupportExtYr5;

      const byoTTV = y === 1 ? byo.ttvOpportunityCost : 0;

      fusAccum += fusByo_annual;
      byoAccum += byoAnnual + byoSuppThisYear + byoTTV;
      rows.push({ year: y, fusion: fusAccum, byo: byoAccum });
    }
    return rows;
  }, [inp, fus, byo]);

  const maxCumul = Math.max(...yearlyData.map((r) => r.byo));

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Serif+Display:ital@0;1&family=DM+Mono:wght@400;500&family=DM+Sans:wght@300;400;500;600&display=swap');

        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

        :root {
          --ink: #0e1117;
          --paper: #f5f3ef;
          --card: #ffffff;
          --fusion: #1a4fd6;
          --fusion-light: #dbeafe;
          --byo: #b45309;
          --byo-light: #fef3c7;
          --green: #15803d;
          --red: #b91c1c;
          --muted: #6b7280;
          --border: #e2ddd6;
          --shadow: 0 1px 3px rgba(0,0,0,.08), 0 4px 16px rgba(0,0,0,.06);
          --radius: 10px;
        }

        body { background: var(--paper); font-family: 'DM Sans', sans-serif; color: var(--ink); }

        .app { max-width: 1320px; margin: 0 auto; padding: 32px 20px 80px; }

        /* HEADER */
        .header { margin-bottom: 36px; }
        .header h1 {
          font-family: 'DM Serif Display', serif;
          font-size: clamp(26px, 4vw, 40px);
          line-height: 1.15;
          letter-spacing: -.5px;
          color: var(--ink);
        }
        .header h1 em { font-style: italic; color: var(--fusion); }
        .header p { color: var(--muted); margin-top: 8px; font-size: 15px; max-width: 640px; }
        .badge-row { display: flex; gap: 10px; margin-top: 14px; flex-wrap: wrap; }
        .badge {
          font-size: 12px; font-weight: 600; padding: 4px 10px; border-radius: 20px;
          font-family: 'DM Mono', monospace; letter-spacing: .3px;
        }
        .badge.fusion { background: var(--fusion-light); color: var(--fusion); }
        .badge.byo { background: var(--byo-light); color: var(--byo); }
        .badge.neutral { background: #f1f5f9; color: #475569; }

        /* KPI CARDS */
        .kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 16px; margin-bottom: 32px; }
        .kpi-card {
          background: var(--card); border-radius: var(--radius); padding: 20px 22px;
          box-shadow: var(--shadow); border: 1px solid var(--border); position: relative; overflow: hidden;
        }
        .kpi-card::before {
          content: ''; position: absolute; top: 0; left: 0; right: 0; height: 3px;
        }
        .kpi-card.fusion::before { background: var(--fusion); }
        .kpi-card.byo::before { background: var(--byo); }
        .kpi-card.savings::before { background: var(--green); }
        .kpi-card.ttv::before { background: #7c3aed; }
        .kpi-label { font-size: 11px; font-weight: 600; text-transform: uppercase; letter-spacing: 1px; color: var(--muted); margin-bottom: 6px; }
        .kpi-value { font-family: 'DM Serif Display', serif; font-size: 28px; line-height: 1; }
        .kpi-card.fusion .kpi-value { color: var(--fusion); }
        .kpi-card.byo .kpi-value { color: var(--byo); }
        .kpi-card.savings .kpi-value { color: var(--green); }
        .kpi-card.ttv .kpi-value { color: #7c3aed; }
        .kpi-sub { font-size: 12px; color: var(--muted); margin-top: 5px; }

        /* LAYOUT */
        .main-grid { display: grid; grid-template-columns: 340px 1fr; gap: 24px; align-items: start; }
        @media (max-width: 900px) { .main-grid { grid-template-columns: 1fr; } }

        /* INPUT PANEL */
        .input-panel {
          background: var(--card); border-radius: var(--radius); box-shadow: var(--shadow);
          border: 1px solid var(--border); overflow: hidden; position: sticky; top: 20px;
        }
        .input-tabs { display: flex; border-bottom: 1px solid var(--border); }
        .input-tab {
          flex: 1; padding: 12px 8px; text-align: center; font-size: 12px; font-weight: 600;
          cursor: pointer; transition: all .15s; color: var(--muted); border: none; background: none;
          letter-spacing: .3px; text-transform: uppercase;
        }
        .input-tab.active { color: var(--fusion); border-bottom: 2px solid var(--fusion); background: var(--fusion-light); }
        .input-sections { padding: 18px; max-height: 72vh; overflow-y: auto; }
        .section-title {
          font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 1.2px;
          color: var(--muted); margin: 18px 0 10px; padding-bottom: 5px; border-bottom: 1px solid var(--border);
        }
        .section-title:first-child { margin-top: 0; }

        .input-group { margin-bottom: 12px; }
        .input-group label { display: block; font-size: 12px; color: var(--muted); margin-bottom: 4px; font-weight: 500; }
        .input-wrap { display: flex; align-items: center; background: var(--paper); border: 1px solid var(--border); border-radius: 6px; overflow: hidden; }
        .input-wrap input {
          flex: 1; border: none; background: transparent; padding: 7px 10px;
          font-family: 'DM Mono', monospace; font-size: 13px; color: var(--ink);
          outline: none; min-width: 0;
        }
        .input-wrap:focus-within { border-color: var(--fusion); box-shadow: 0 0 0 2px rgba(26,79,214,.12); }
        .prefix, .suffix { padding: 7px 8px; font-size: 12px; color: var(--muted); font-family: 'DM Mono', monospace; background: #f9f9f7; }
        .toggle-btn {
          padding: 7px 18px; border-radius: 6px; border: 1px solid var(--border);
          font-size: 12px; font-weight: 600; cursor: pointer; transition: all .15s;
        }
        .toggle-btn.on { background: #dcfce7; color: var(--green); border-color: #86efac; }
        .toggle-btn.off { background: #fee2e2; color: var(--red); border-color: #fca5a5; }

        /* RESULTS PANEL */
        .results-panel { }
        .result-tabs { display: flex; gap: 4px; margin-bottom: 20px; flex-wrap: wrap; }
        .result-tab {
          padding: 8px 18px; border-radius: 6px; font-size: 13px; font-weight: 600;
          cursor: pointer; transition: all .15s; border: 1px solid var(--border);
          background: var(--card); color: var(--muted);
        }
        .result-tab.active { background: var(--ink); color: #fff; border-color: var(--ink); }

        .card {
          background: var(--card); border-radius: var(--radius); box-shadow: var(--shadow);
          border: 1px solid var(--border); padding: 24px; margin-bottom: 20px;
        }
        .card-title {
          font-family: 'DM Serif Display', serif; font-size: 18px; margin-bottom: 16px;
          display: flex; align-items: center; gap: 10px;
        }
        .card-title span { font-size: 12px; font-family: 'DM Sans', sans-serif; color: var(--muted); font-weight: 400; }

        /* WATERFALL TABLE */
        table { width: 100%; border-collapse: collapse; font-size: 13px; }
        thead th {
          text-align: left; padding: 8px 12px; font-size: 11px; text-transform: uppercase;
          letter-spacing: .8px; color: var(--muted); border-bottom: 2px solid var(--border);
          font-weight: 700;
        }
        thead th.num { text-align: right; }
        thead th.fusion-col { color: var(--fusion); }
        thead th.byo-col { color: var(--byo); }
        tbody td { padding: 9px 12px; border-bottom: 1px solid #f0ede8; vertical-align: middle; }
        tbody td.num { text-align: right; font-family: 'DM Mono', monospace; font-size: 12px; }
        tbody tr:hover { background: #fafaf8; }
        .highlight-row { background: #f8f9ff !important; font-weight: 700; font-size: 14px; }
        .highlight-row td { border-top: 2px solid var(--border); border-bottom: 2px solid var(--border); }
        .green { color: var(--green); }
        .red { color: var(--red); }
        .delta { font-weight: 600; }

        /* BAR CHART */
        .bar-chart { display: flex; flex-direction: column; gap: 10px; }
        .bar-row { display: flex; align-items: center; gap: 12px; }
        .bar-label { width: 170px; font-size: 12px; color: var(--muted); text-align: right; flex-shrink: 0; }
        .bar-track { flex: 1; background: #f0ede8; border-radius: 4px; height: 24px; position: relative; display: flex; align-items: center; }
        .bar-fill { height: 100%; border-radius: 4px; transition: width .4s cubic-bezier(.4,0,.2,1); }
        .bar-fill.fusion { background: var(--fusion); opacity: .85; }
        .bar-fill.byo { background: var(--byo); opacity: .85; }
        .bar-value { position: absolute; left: calc(100% + 8px); white-space: nowrap; font-size: 11px; font-family: 'DM Mono', monospace; color: var(--ink); font-weight: 500; }

        /* CUMULATIVE CHART */
        .chart-wrap { overflow-x: auto; }
        svg text { font-family: 'DM Sans', sans-serif; }

        /* QUALITATIVE GRID */
        .qual-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
        @media (max-width: 640px) { .qual-grid { grid-template-columns: 1fr; } }
        .qual-card {
          border-radius: 8px; padding: 16px 18px;
        }
        .qual-card.fusion-bg { background: var(--fusion-light); border: 1px solid #bfdbfe; }
        .qual-card.byo-bg { background: var(--byo-light); border: 1px solid #fde68a; }
        .qual-card h4 { font-size: 13px; font-weight: 700; margin-bottom: 10px; display: flex; align-items: center; gap: 6px; }
        .qual-card h4.fusion { color: var(--fusion); }
        .qual-card h4.byo { color: var(--byo); }
        .qual-item { font-size: 12.5px; color: #374151; margin-bottom: 6px; padding-left: 14px; position: relative; line-height: 1.5; }
        .qual-item::before { content: '✓'; position: absolute; left: 0; color: var(--green); font-weight: 700; }
        .qual-item.con::before { content: '✗'; color: var(--red); }

        /* SCROLLBAR */
        .input-sections::-webkit-scrollbar { width: 4px; }
        .input-sections::-webkit-scrollbar-track { background: transparent; }
        .input-sections::-webkit-scrollbar-thumb { background: var(--border); border-radius: 4px; }

        .divider { height: 1px; background: var(--border); margin: 20px 0; }
      `}</style>

      <div className="app">
        {/* HEADER */}
        <div className="header">
          <h1>Fusion HCI vs <em>Build-Your-Own</em><br />Total Cost of Ownership</h1>
          <p>5-Year comparative TCO model — Baremetal OpenShift · NPV-adjusted · {inp.fusionNodes}-node cluster</p>
          <div className="badge-row">
            <span className="badge fusion">● Fusion HCI Appliance</span>
            <span className="badge byo">● BYO Infrastructure</span>
            <span className="badge neutral">5-Year Model · {inp.discountRate}% Discount Rate</span>
          </div>
        </div>

        {/* KPI CARDS */}
        <div className="kpi-grid">
          <div className="kpi-card fusion">
            <div className="kpi-label">Fusion HCI Total TCO</div>
            <div className="kpi-value">{fmt(fus.total)}</div>
            <div className="kpi-sub">{inp.years}-year NPV-adjusted</div>
          </div>
          <div className="kpi-card byo">
            <div className="kpi-label">BYO Infrastructure TCO</div>
            <div className="kpi-value">{fmt(byo.total)}</div>
            <div className="kpi-sub">{inp.years}-year NPV-adjusted</div>
          </div>
          <div className="kpi-card savings">
            <div className="kpi-label">Fusion HCI Savings</div>
            <div className="kpi-value">{fmt(savings)}</div>
            <div className="kpi-sub">{savingsPct}% lower TCO vs BYO</div>
          </div>
          <div className="kpi-card ttv">
            <div className="kpi-label">Time-to-Value Advantage</div>
            <div className="kpi-value">{ttvDelta}wks</div>
            <div className="kpi-sub">Faster to production ({fmt(byo.ttvOpportunityCost)} opp. cost)</div>
          </div>
        </div>

        {/* MAIN GRID */}
        <div className="main-grid">
          {/* INPUT PANEL */}
          <div className="input-panel">
            <div className="input-tabs">
              {["fusion", "byo", "ops", "risk"].map((t) => (
                <button
                  key={t}
                  className={`input-tab ${activeInputSection === t ? "active" : ""}`}
                  onClick={() => setActiveInputSection(t)}
                >
                  {t === "fusion" ? "Fusion" : t === "byo" ? "BYO Infra" : t === "ops" ? "Ops" : "Risk"}
                </button>
              ))}
            </div>
            <div className="input-sections">
              {activeInputSection === "fusion" && (
                <>
                  <div className="section-title">Fusion HCI Configuration</div>
                  <NumberInput label="Number of Nodes" value={inp.fusionNodes} onChange={set("fusionNodes")} prefix="" suffix="nodes" />
                  <NumberInput label="vCPU Cores per Node" value={inp.fusionCoresPerNode} onChange={set("fusionCoresPerNode")} prefix="" suffix="cores" />
                  <NumberInput label="RAM per Node (GB)" value={inp.fusionRAMPerNode} onChange={set("fusionRAMPerNode")} prefix="" suffix="GB" />
                  <NumberInput label="NVMe per Node (TB)" value={inp.fusionNVMePerNode} onChange={set("fusionNVMePerNode")} prefix="" suffix="TB" />

                  <div className="section-title">Appliance Pricing (All-In)</div>
                  <NumberInput label="Fusion HCI Appliance Price" value={inp.fusionAppliancePrice} onChange={set("fusionAppliancePrice")} tooltip="All-in: HW + Fusion HCI SW + Infrastructure Management SW + Support for contract period. OCP subscriptions billed separately." />
                  <NumberInput label="Vendor Deployment Days" value={inp.fusionDeployDays} onChange={set("fusionDeployDays")} prefix="" suffix="days" />
                  <NumberInput label="Vendor Day Rate" value={inp.fusionDeployDayRate} onChange={set("fusionDeployDayRate")} />
                  <NumberInput label="Deployment Admin TTV (weeks)" value={inp.fusionTTVWeeks} onChange={set("fusionTTVWeeks")} prefix="" suffix="wks" />

                  <div className="section-title">Fusion HCI Software - Additional (Annual — not in appliance price)</div>
                  <NumberInput label="OCP Baremetal Sub (per node / yr)" value={inp.ocpSubsPerNode} onChange={set("ocpSubsPerNode")} tooltip="OCP subscription is billed separately from the Fusion HCI appliance. Same per-node rate applies to BYO Infrastructure for an apples-to-apples comparison." />
                </>
              )}
              {activeInputSection === "byo" && (
                <>
                  <div className="section-title">BYO Compute Servers</div>
                  <NumberInput label="Servers Needed" value={inp.byoServersNeeded} onChange={set("byoServersNeeded")} prefix="" suffix="nodes" />
                  <NumberInput label="Server Unit Cost" value={inp.byoServerUnitCost} onChange={set("byoServerUnitCost")} />
                  <NumberInput label="Warranty / Support (Yr 1-3, /server/yr)" value={inp.byoServerWarranty3yr} onChange={set("byoServerWarranty3yr")} />
                  <NumberInput label="Warranty Ext (Yr 4, /server)" value={inp.byoServerWarrantyExtYr4} onChange={set("byoServerWarrantyExtYr4")} />
                  <NumberInput label="Warranty Ext (Yr 5, /server)" value={inp.byoServerWarrantyExtYr5} onChange={set("byoServerWarrantyExtYr5")} />

                  <div className="section-title">BYO Networking</div>
                  <NumberInput label="ToR Switch Count" value={inp.byoSwitchCount} onChange={set("byoSwitchCount")} prefix="" suffix="switches" />
                  <NumberInput label="ToR Switch Unit Cost (25G)" value={inp.byoTopOfRackSwitch25G} onChange={set("byoTopOfRackSwitch25G")} />
                  <NumberInput label="Switch Support (Yr 1-3, /switch/yr)" value={inp.byoSwitchSupport3yr} onChange={set("byoSwitchSupport3yr")} />
                  <NumberInput label="Cables & DAC / Fiber" value={inp.byoCablesCost} onChange={set("byoCablesCost")} />

                  <div className="section-title">BYO Infrastructure Software - Additional (Annual)</div>
                  <NumberInput label="OCP Baremetal Sub (per node / yr)" value={inp.ocpSubsPerNode} onChange={set("ocpSubsPerNode")} tooltip="OCP subscription applies to both Fusion HCI and BYO Infrastructure at the same per-node rate. Edit here or on the Fusion tab — it's the same input." />

                  <div className="section-title">BYO Only Software (Annual — included in Fusion HCI appliance)</div>
                  <NumberInput label="Fusion Data Services SW (annual)" value={inp.byoFusionDataServicesSub} onChange={set("byoFusionDataServicesSub")} tooltip="Fusion Data Services SW — included in Fusion HCI appliance, separate annual sub for BYO Infrastructure" />
                  <NumberInput label="Infrastructure Management SW (Ceph/Portworx/etc, annual)" value={inp.byoHCIManagementSW} onChange={set("byoHCIManagementSW")} tooltip="Infrastructure management software — included in Fusion HCI appliance, separate annual sub for BYO Infrastructure" />

                  <div className="section-title">BYO External Storage</div>
                  <Toggle label="External Storage Needed?" value={inp.byoExternalStorageNeeded} onChange={set("byoExternalStorageNeeded")} />
                  {inp.byoExternalStorageNeeded && (
                    <>
                      <NumberInput label="External Storage CAPEX" value={inp.byoExternalStorageCost} onChange={set("byoExternalStorageCost")} />
                      <NumberInput label="External Storage Support (annual)" value={inp.byoExternalStorageSupport} onChange={set("byoExternalStorageSupport")} />
                    </>
                  )}

                  <div className="section-title">BYO Deployment</div>
                  <NumberInput label="Deploy Days (PS + internal)" value={inp.byoDeployDays} onChange={set("byoDeployDays")} prefix="" suffix="days" />
                  <NumberInput label="PS Day Rate" value={inp.byoPSDayRate} onChange={set("byoPSDayRate")} />
                  <NumberInput label="Internal Engineers on Deploy" value={inp.byoInternalDeployEngineers} onChange={set("byoInternalDeployEngineers")} prefix="" suffix="FTE" />
                  <NumberInput label="Internal Daily Loaded Rate" value={inp.byoInternalDailyRate} onChange={set("byoInternalDailyRate")} />
                  <NumberInput label="BYO TTV to Production (weeks)" value={inp.byoTTVWeeks} onChange={set("byoTTVWeeks")} prefix="" suffix="wks" />
                </>
              )}
              {activeInputSection === "ops" && (
                <>
                  <div className="section-title">Operations Labor</div>
                  <NumberInput label="Fusion HCI Admin FTE" value={inp.fusionFTEAdmin} onChange={set("fusionFTEAdmin")} prefix="" suffix="FTE" />
                  <NumberInput label="BYO Admin FTE" value={inp.byoFTEAdmin} onChange={set("byoFTEAdmin")} prefix="" suffix="FTE" />
                  <NumberInput label="Avg FTE Fully-Loaded Cost" value={inp.avgFTEFullLoadedCost} onChange={set("avgFTEFullLoadedCost")} />

                  <div className="section-title">Facilities & Power</div>
                  <NumberInput label="Rack Unit / Month (DC/colo)" value={inp.rackUnitMonthCost} onChange={set("rackUnitMonthCost")} />
                  <NumberInput label="Power kW per Node" value={inp.powerKWPerNode} onChange={set("powerKWPerNode")} prefix="" suffix="kW" />
                  <NumberInput label="Power Cost per kWh" value={inp.powerCostPerKWH} onChange={set("powerCostPerKWH")} prefix="$" suffix="/kWh" />

                  <div className="section-title">Business Value</div>
                  <NumberInput label="Weekly Business Value in Production" value={inp.weeklyBusinessValue} onChange={set("weeklyBusinessValue")} tooltip="Value of each week earlier your platform is live" />

                  <div className="section-title">Model Settings</div>
                  <NumberInput label="Discount Rate (NPV)" value={inp.discountRate} onChange={set("discountRate")} prefix="" suffix="%" />
                  <NumberInput label="Hardware Disposal Cost / Node" value={inp.hardwareDisposalCost} onChange={set("hardwareDisposalCost")} />
                </>
              )}
              {activeInputSection === "risk" && (
                <>
                  <div className="section-title">Downtime & Risk</div>
                  <NumberInput label="Fusion HCI Downtime (hrs/yr)" value={inp.fusionAnnualDowntimeHours} onChange={set("fusionAnnualDowntimeHours")} prefix="" suffix="hrs" tooltip="Integrated HCI with validated HW/SW — less unplanned downtime" />
                  <NumberInput label="BYO Downtime (hrs/yr)" value={inp.byoAnnualDowntimeHours} onChange={set("byoAnnualDowntimeHours")} prefix="" suffix="hrs" tooltip="Multi-vendor BYO stacks have higher integration risk and downtime" />
                  <NumberInput label="Downtime Cost per Hour" value={inp.downtimeCostPerHour} onChange={set("downtimeCostPerHour")} />
                  <div className="section-title">Savings Summary</div>
                  <div className="qual-item" style={{paddingLeft:0, position:'relative', paddingLeft:'14px'}}>
                    <span style={{position:'absolute',left:0,color:'var(--green)',fontWeight:700}}>✓</span>
                    Fusion downtime cost (5yr NPV): {fmt(fus.downtimePV)}
                  </div>
                  <div className="qual-item" style={{position:'relative', paddingLeft:'14px', marginTop:'4px'}}>
                    <span style={{position:'absolute',left:0,color:'var(--red)',fontWeight:700}}>✗</span>
                    BYO downtime cost (5yr NPV): {fmt(byo.downtimePV)}
                  </div>
                  <div style={{marginTop:'8px', fontSize:'12px', fontWeight:600, color:'var(--green)'}}>
                    Risk savings: {fmt(byo.downtimePV - fus.downtimePV)}
                  </div>
                </>
              )}
            </div>
          </div>

          {/* RESULTS */}
          <div className="results-panel">
            <div className="result-tabs">
              {[["summary","Summary"],["breakdown","Cost Breakdown"],["cumulative","Cumulative Spend"],["qualitative","Value Drivers"]].map(([k,l]) => (
                <button key={k} className={`result-tab ${activeTab===k?"active":""}`} onClick={()=>setActiveTab(k)}>{l}</button>
              ))}
            </div>

            {/* SUMMARY TAB */}
            {activeTab === "summary" && (
              <>
                <div className="card">
                  <div className="card-title">5-Year TCO Comparison <span>NPV-Adjusted at {inp.discountRate}%</span></div>
                  <table>
                    <thead>
                      <tr>
                        <th>Cost Component</th>
                        <th className="num fusion-col">Fusion HCI</th>
                        <th className="num byo-col">BYO Infra</th>
                        <th className="num">BYO Premium</th>
                      </tr>
                    </thead>
                    <tbody>
                      <WaterfallRow label="Hardware / Appliance (incl. Fusion HCI SW + Infra Mgmt SW)" fusion={fus.hardwareSW} byo={byo.servers + byo.externalStorage} />
                      <WaterfallRow label="OCP Subscriptions (PV) — both solutions" fusion={fus.ocpSubPV} byo={byo.ocpSubPV} />
                      <WaterfallRow label="Fusion Data Services SW (PV) — BYO only" fusion={0} byo={pvShared(byo.fusionDataSvcAnnual)} />
                      <WaterfallRow label="Infrastructure Management SW (PV) — BYO only" fusion={0} byo={pvShared(byo.hciMgmtSwAnnual)} />
                      <WaterfallRow label="Networking (CAPEX)" fusion={0} byo={byo.networking} />
                      <WaterfallRow label="Support / Warranty (5yr)" fusion={fus.support} byo={byo.serverSupport + byo.switchSupport + byo.externalStorageSupportPV} />
                      <WaterfallRow label="Deployment / Professional Services" fusion={fus.deployment} byo={byo.deployment} />
                      <WaterfallRow label="Integration & Validation Labor" fusion={0} byo={byo.integrationLabor} />
                      <WaterfallRow label="Operations Labor (PV)" fusion={fus.laborPV} byo={byo.laborPV} />
                      <WaterfallRow label="Facilities & Power (PV)" fusion={fus.facilityPV} byo={byo.facilityPV} />
                      <WaterfallRow label="Downtime Risk (PV)" fusion={fus.downtimePV} byo={byo.downtimePV} />
                      <WaterfallRow label="Training" fusion={fus.training} byo={byo.training} />
                      <WaterfallRow label="Time-to-Value Opportunity Cost" fusion={fus.ttvOpportunityCost} byo={byo.ttvOpportunityCost} />
                      <WaterfallRow label="Hardware Disposal" fusion={fus.disposal} byo={byo.disposal} />
                      <WaterfallRow label="TOTAL 5-YEAR TCO" fusion={fus.total} byo={byo.total} highlight />
                    </tbody>
                  </table>
                </div>
                <div className="card">
                  <div className="card-title">Key Metrics</div>
                  <table>
                    <thead>
                      <tr><th>Metric</th><th className="num fusion-col">Fusion HCI</th><th className="num byo-col">BYO</th></tr>
                    </thead>
                    <tbody>
                      <tr><td>Time to Production</td><td className="num" style={{color:'var(--fusion)',fontWeight:600}}>{inp.fusionTTVWeeks} weeks</td><td className="num" style={{color:'var(--byo)',fontWeight:600}}>{inp.byoTTVWeeks} weeks</td></tr>
                      <tr><td>Admin FTE Required</td><td className="num">{inp.fusionFTEAdmin} FTE</td><td className="num">{inp.byoFTEAdmin} FTE</td></tr>
                      <tr><td>Annual Downtime (hrs)</td><td className="num">{inp.fusionAnnualDowntimeHours} hrs</td><td className="num">{inp.byoAnnualDowntimeHours} hrs</td></tr>
                      <tr><td>Annual OpEx (OCP + labor + facility + power)</td>
                        <td className="num">{fmt(fus.ocpSubAnnual + fus.laborAnnual + fus.facilityAnnual + fus.powerAnnual)}</td>
                        <td className="num">{fmt(byo.ocpSubAnnual + byo.laborAnnual + byo.facilityAnnual + byo.powerAnnual + byo.byoOnlySwAnnual)}</td>
                      </tr>
                      <tr><td>Upfront CAPEX (Year 0)</td>
                        <td className="num">{fmt(fus.hardwareSW + fus.deployment + fus.training)}</td>
                        <td className="num">{fmt(byo.servers + byo.networking + byo.externalStorage + byo.deployment + byo.training + byo.integrationLabor)}</td>
                      </tr>
                    </tbody>
                  </table>
                </div>
              </>
            )}

            {/* BREAKDOWN TAB */}
            {activeTab === "breakdown" && (
              <>
                <div className="card">
                  <div className="card-title" style={{color:'var(--fusion)'}}>Fusion HCI — Cost Drivers</div>
                  <BarChart data={fusionBarData} />
                </div>
                <div className="card">
                  <div className="card-title" style={{color:'var(--byo)'}}>BYO Infrastructure — Cost Drivers</div>
                  <BarChart data={byoBarData} />
                </div>
              </>
            )}

            {/* CUMULATIVE TAB */}
            {activeTab === "cumulative" && (
              <div className="card">
                <div className="card-title">Cumulative Spend Over {inp.years} Years <span>Undiscounted nominal cash flows</span></div>
                <div className="chart-wrap">
                  <svg viewBox={`0 0 680 320`} width="100%" style={{display:'block'}}>
                    {/* Grid */}
                    {[0,0.25,0.5,0.75,1].map((t,i) => (
                      <g key={i}>
                        <line x1="60" y1={280-t*240} x2="660" y2={280-t*240} stroke="#e2ddd6" strokeWidth="1" />
                        <text x="52" y={284-t*240} textAnchor="end" fontSize="10" fill="#9ca3af">
                          {fmt(t*maxCumul)}
                        </text>
                      </g>
                    ))}
                    {/* X axis */}
                    {yearlyData.map((d,i) => (
                      <text key={i} x={60 + i*(600/(inp.years))} y="298" textAnchor="middle" fontSize="11" fill="#6b7280">
                        {d.year === 0 ? "Y0" : `Y${d.year}`}
                      </text>
                    ))}
                    {/* BYO line */}
                    <polyline
                      fill="none" stroke="var(--byo)" strokeWidth="2.5"
                      points={yearlyData.map((d,i) => `${60+i*(600/inp.years)},${280-(d.byo/maxCumul)*240}`).join(" ")}
                    />
                    {/* Fusion line */}
                    <polyline
                      fill="none" stroke="var(--fusion)" strokeWidth="2.5"
                      points={yearlyData.map((d,i) => `${60+i*(600/inp.years)},${280-(d.fusion/maxCumul)*240}`).join(" ")}
                    />
                    {/* Dots */}
                    {yearlyData.map((d,i) => (
                      <g key={i}>
                        <circle cx={60+i*(600/inp.years)} cy={280-(d.byo/maxCumul)*240} r="4" fill="var(--byo)" />
                        <circle cx={60+i*(600/inp.years)} cy={280-(d.fusion/maxCumul)*240} r="4" fill="var(--fusion)" />
                      </g>
                    ))}
                    {/* Labels */}
                    <text x="640" y={280-(yearlyData[yearlyData.length-1].byo/maxCumul)*240-8} fontSize="11" fill="var(--byo)" fontWeight="600">BYO</text>
                    <text x="640" y={280-(yearlyData[yearlyData.length-1].fusion/maxCumul)*240-8} fontSize="11" fill="var(--fusion)" fontWeight="600">Fusion</text>
                    {/* Savings annotation at Y5 */}
                    {(() => {
                      const last = yearlyData[yearlyData.length-1];
                      const x = 60+(inp.years)*(600/inp.years);
                      const yF = 280-(last.fusion/maxCumul)*240;
                      const yB = 280-(last.byo/maxCumul)*240;
                      const mid = (yF+yB)/2;
                      return (
                        <g>
                          <line x1={x-30} y1={yF} x2={x-30} y2={yB} stroke="#15803d" strokeWidth="1.5" strokeDasharray="3,2" />
                          <text x={x-28} y={mid} fontSize="10" fill="#15803d" fontWeight="700">{fmt(last.byo-last.fusion)}</text>
                          <text x={x-28} y={mid+13} fontSize="10" fill="#15803d">savings</text>
                        </g>
                      );
                    })()}
                  </svg>
                </div>
                <div style={{marginTop:16}}>
                  <table>
                    <thead>
                      <tr><th>Year</th><th className="num fusion-col">Fusion HCI (Cumul)</th><th className="num byo-col">BYO (Cumul)</th><th className="num">Cumul Savings</th></tr>
                    </thead>
                    <tbody>
                      {yearlyData.map((d,i) => (
                        <tr key={i}>
                          <td>Year {d.year}</td>
                          <td className="num">{fmt(d.fusion)}</td>
                          <td className="num">{fmt(d.byo)}</td>
                          <td className="num green" style={{fontWeight:600}}>{fmt(d.byo-d.fusion)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* QUALITATIVE TAB */}
            {activeTab === "qualitative" && (
              <>
                <div className="card">
                  <div className="card-title">Appliance vs BYO — Value Driver Analysis</div>
                  <div className="qual-grid">
                    <div className="qual-card fusion-bg">
                      <h4 className="fusion">✦ Fusion HCI Advantages</h4>
                      <div className="qual-item">Pre-validated HW/SW stack — zero integration risk, single-vendor accountability</div>
                      <div className="qual-item">Turnkey deployment in {inp.fusionTTVWeeks} weeks vs {inp.byoTTVWeeks} weeks BYO — {ttvDelta}wk faster time to revenue</div>
                      <div className="qual-item">Included Fusion HCI SW + Infrastructure Management SW in appliance price — no annual subscription management or renewal risk for these components</div>
                      <div className="qual-item">Single support number for HW, network, storage, OCP, and HCI stack — faster MTTR</div>
                      <div className="qual-item">Predictable CAPEX — total cost fixed at purchase, no surprise subscription escalations</div>
                      <div className="qual-item">Lower admin burden ({inp.fusionFTEAdmin} FTE vs {inp.byoFTEAdmin} FTE) — frees engineering time for business value</div>
                      <div className="qual-item">Factory-configured and rack-ready — no procurement coordination across 5+ vendors</div>
                      <div className="qual-item">Validated firmware/driver/SW versioning prevents "configuration drift" issues</div>
                      <div className="qual-item">Lifecycle management handled by vendor — reduces risk of stranded hardware investments</div>
                    </div>
                    <div className="qual-card byo-bg">
                      <h4 className="byo">⚠ BYO Hidden Cost Risks</h4>
                      <div className="qual-item con">Multi-vendor finger-pointing during incidents — extended MTTR and escalation delays</div>
                      <div className="qual-item con">Software subscription renewals (OCP, storage, HCI mgmt) subject to annual price escalation</div>
                      <div className="qual-item con">Integration testing and validation required across every HW/SW combination change</div>
                      <div className="qual-item con">{inp.byoDeployDays}-day deployment window ties up {inp.byoInternalDeployEngineers} internal engineers and PS resources</div>
                      <div className="qual-item con">Separate vendor contracts and renewal cycles create procurement overhead</div>
                      <div className="qual-item con">Higher skilled FTE requirement ({inp.byoFTEAdmin} FTE) — harder to retain deep multi-stack expertise</div>
                      <div className="qual-item con">Warranty extension pricing increases in years 4-5, often with service level reductions</div>
                      <div className="qual-item con">Configuration drift risk — firmware, OS, and SW divergence leads to unsupported states</div>
                      <div className="qual-item con">Hardware sourcing delays (supply chain) can extend deployment timeline unpredictably</div>
                    </div>
                  </div>
                </div>
                <div className="card">
                  <div className="card-title">Soft Cost & Risk Summary</div>
                  <table>
                    <thead>
                      <tr><th>Risk / Value Driver</th><th className="num fusion-col">Fusion HCI</th><th className="num byo-col">BYO</th></tr>
                    </thead>
                    <tbody>
                      <tr><td>Vendor Accountability</td><td className="num green" style={{fontWeight:600}}>Single</td><td className="num" style={{color:'var(--byo)',fontWeight:600}}>5+ Vendors</td></tr>
                      <tr><td>Support Model</td><td className="num green" style={{fontWeight:600}}>Unified</td><td className="num" style={{color:'var(--byo)',fontWeight:600}}>Split</td></tr>
                      <tr><td>Compliance / Validated Config</td><td className="num green" style={{fontWeight:600}}>Factory</td><td className="num" style={{color:'var(--byo)'}}>Manual</td></tr>
                      <tr><td>Procurement Events (5yr)</td><td className="num green" style={{fontWeight:600}}>1</td><td className="num" style={{color:'var(--byo)',fontWeight:600}}>10+</td></tr>
                      <tr><td>SW Price Escalation Risk</td><td className="num green" style={{fontWeight:600}}>None (fixed)</td><td className="num" style={{color:'var(--byo)',fontWeight:600}}>High (annual)</td></tr>
                      <tr><td>Annual Unplanned Downtime</td><td className="num green" style={{fontWeight:600}}>{inp.fusionAnnualDowntimeHours} hrs</td><td className="num" style={{color:'var(--byo)',fontWeight:600}}>{inp.byoAnnualDowntimeHours} hrs</td></tr>
                      <tr><td>Ops Labor Cost (annual)</td><td className="num green" style={{fontWeight:600}}>{fmt(fus.laborAnnual)}</td><td className="num" style={{color:'var(--byo)',fontWeight:600}}>{fmt(byo.laborAnnual)}</td></tr>
                      <tr><td>5yr Downtime Cost (NPV)</td><td className="num green" style={{fontWeight:600}}>{fmt(fus.downtimePV)}</td><td className="num" style={{color:'var(--byo)',fontWeight:600}}>{fmt(byo.downtimePV)}</td></tr>
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </div>
        </div>

        <div style={{marginTop:24, fontSize:11, color:'var(--muted)', lineHeight:1.6, maxWidth:900}}>
          <strong>Methodology notes:</strong> All future costs discounted at {inp.discountRate}% NPV. Hardware CAPEX shown undiscounted (Year 0). Software subscriptions PV-discounted over {inp.years} years. Downtime costs represent expected annual risk based on hrs/yr × $/hr inputs. Time-to-value opportunity cost = (BYO TTV − Fusion TTV) weeks × weekly business value. This model is intended as a directional decision-support tool; validate inputs against current vendor quotes and your organization's specific fully-loaded labor rates.
        </div>
      </div>
    </>
  );
}
