import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowRight, Check, Compass, FileText, MapPin, PanelsTopLeft, Plus, Sun, Trash2, Zap } from 'lucide-react';
import {
  type ApplianceUsage,
  APPLIANCE_ENERGY_PROFILES,
  calculateSolarSizing,
  DEFAULT_INSTALLATION_COST_PER_KWP_INR,
  INDIA_SOLAR_RESOURCE_PROFILES,
  SolarResourceUnavailableError,
  type SolarSizingInput,
  type SolarSizingResult
} from '../lib/solarSizing';
import './SolarSizingPage.css';

interface SizingForm {
  customerName: string;
  location: string;
  averageMonthlyBill: string;
  unitPrice: string;
  monthlyUnits: string;
  sanctionedLoad: string;
  connectionType: 'residential' | 'non-residential';
  subsidyRegion: 'standard' | 'special';
  roofArea: string;
  orientation: SolarSizingInput['orientation'];
  tilt: string;
  shading: SolarSizingInput['shading'];
}

interface ApplianceDraft {
  id: string;
  name: string;
  customName: string;
  quantity: string;
}

const applianceOptions = [
  'AC', 'Refrigerator', 'Washing Machine', 'Geyser', 'Fan', 'Lights',
  'TV', 'Water Pump', 'Computer', 'EV Charger', 'Other'
];

const initialForm: SizingForm = {
  customerName: '',
  location: '',
  averageMonthlyBill: '',
  unitPrice: '',
  monthlyUnits: '',
  sanctionedLoad: '',
  connectionType: 'residential',
  subsidyRegion: 'standard',
  roofArea: '',
  orientation: 'south',
  tilt: '20',
  shading: 'low'
};

const currency = (value: number) => `₹${Math.round(value).toLocaleString('en-IN')}`;
const number = (value: number, digits = 1) => value.toLocaleString('en-IN', { maximumFractionDigits: digits });
const SQFT_PER_M2 = 10.7639104167;

export function SolarSizingPage() {
  const navigate = useNavigate();
  const [form, setForm] = useState(initialForm);
  const [appliances, setAppliances] = useState<ApplianceDraft[]>([]);
  const [result, setResult] = useState<SolarSizingResult | null>(null);
  const [resultCustomer, setResultCustomer] = useState('');
  const [error, setError] = useState('');

  const update = <K extends keyof SizingForm>(key: K, value: SizingForm[K]) => {
    setForm(current => ({ ...current, [key]: value }));
    setError('');
  };

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    try {
      const applianceUsage: ApplianceUsage[] = appliances.map(appliance => ({
        name: appliance.name === 'Other' ? appliance.customName.trim() : appliance.name,
        profileName: appliance.name,
        quantity: Number(appliance.quantity)
      }));
      const input: SolarSizingInput = {
        averageMonthlyBillInr: Number(form.averageMonthlyBill),
        monthlyUnitsConsumed: Number(form.monthlyUnits),
        sanctionedLoadKw: Number(form.sanctionedLoad),
        appliances: applianceUsage,
        tariffPerKwh: Number(form.unitPrice),
        connectionType: form.connectionType,
        subsidyRegion: form.subsidyRegion,
        roofAreaM2: Number(form.roofArea) / SQFT_PER_M2,
        location: form.location,
        orientation: form.orientation,
        tiltDegrees: Number(form.tilt),
        shading: form.shading
      };
      setResult(calculateSolarSizing(input));
      setResultCustomer(form.customerName.trim());
    } catch (calculationError) {
      setResult(null);
      setError(calculationError instanceof SolarResourceUnavailableError || calculationError instanceof Error
        ? calculationError.message
        : 'Unable to calculate a preliminary system size. Check the entered values and try again.');
    }
  };

  return <div className="solar-sizing-page">
    <header className="solar-sizing-heading">
      <div>
        <span className="solar-sizing-eyebrow"><Sun size={13} /> PRELIMINARY PV DESIGN TOOL</span>
        <h1>Solar System Sizing</h1>
        <p>Estimate a rooftop PV system using local solar resource and site conditions.</p>
      </div>
      <span className="sizing-estimate-tag"><span /> Preliminary estimate</span>
    </header>

    <div className="solar-sizing-layout">
      <form className="sizing-form-card" onSubmit={submit}>
        <div className="sizing-form-intro">
          <span className="sizing-section-icon"><PanelsTopLeft size={17} /></span>
          <div><h2>Site and energy inputs</h2><p>Enter the details available for this customer.</p></div>
        </div>

        <div className="sizing-form-grid">
          <label className="sizing-field sizing-field-wide">
            <span>Customer Name</span>
            <input value={form.customerName} onChange={event => update('customerName', event.target.value)} autoComplete="name" placeholder="e.g. Rahul Sharma" required />
          </label>

          <label className="sizing-field sizing-field-wide">
            <span>Location / City</span>
            <span className="sizing-input-icon"><MapPin size={15} /><input list="solar-resource-cities" value={form.location} onChange={event => update('location', event.target.value)} placeholder="Select a supported Indian city" autoComplete="address-level2" required /></span>
            <datalist id="solar-resource-cities">{INDIA_SOLAR_RESOURCE_PROFILES.map(profile => <option key={profile.city} value={profile.city} />)}</datalist>
            <small>City-level annual plane-of-array resource estimate; choose a listed city.</small>
          </label>

          <label className="sizing-field sizing-field-wide">
            <span>Average Monthly Electricity Bill</span>
            <span className="sizing-unit-input"><input type="number" min="0.01" max="1000000000" step="any" value={form.averageMonthlyBill} onChange={event => update('averageMonthlyBill', event.target.value)} placeholder="e.g. 8000" required /><span>₹ / month</span></span>
            <small>Enter the average amount paid per month; usage is cross-checked against monthly units and appliance profiles.</small>
          </label>

          <label className="sizing-field">
            <span>Monthly Units Consumed</span>
            <span className="sizing-unit-input"><input type="number" min="1" max="10000000" step="any" value={form.monthlyUnits} onChange={event => update('monthlyUnits', event.target.value)} placeholder="e.g. 950" required /><span>units / month</span></span>
          </label>
          <label className="sizing-field">
            <span>Sanctioned Load</span>
            <span className="sizing-unit-input"><input type="number" min="0.1" max="100000" step="any" value={form.sanctionedLoad} onChange={event => update('sanctionedLoad', event.target.value)} placeholder="e.g. 5" required /><span>kW</span></span>
          </label>

          <fieldset className="sizing-field sizing-field-wide sizing-appliance-section">
            <legend>Appliance Usage <small>Optional · helps cross-check your consumption</small></legend>
            {appliances.length > 0 && <div className="sizing-appliance-list">
              {appliances.map((appliance, index) => <div className={`sizing-appliance-row ${appliance.name === 'Other' ? 'sizing-appliance-row-custom' : ''}`} key={appliance.id}>
                <label className="sizing-appliance-name">
                  <span className="sr-only">Appliance {index + 1} name</span>
                  <select value={appliance.name} onChange={event => setAppliances(current => current.map(item => item.id === appliance.id ? { ...item, name: event.target.value } : item))} aria-label={`Appliance ${index + 1} name`}>
                    {applianceOptions.map(name => <option key={name}>{name}</option>)}
                  </select>
                </label>
                {appliance.name === 'Other' && <label className="sizing-appliance-custom">
                  <span className="sr-only">Custom appliance name</span>
                  <input value={appliance.customName} onChange={event => setAppliances(current => current.map(item => item.id === appliance.id ? { ...item, customName: event.target.value } : item))} placeholder="Appliance name" maxLength={80} required aria-label="Custom appliance name" />
                </label>}
                <label>
                  <span className="sr-only">Quantity</span>
                  <input type="number" min="1" max="1000" step="1" value={appliance.quantity} onChange={event => setAppliances(current => current.map(item => item.id === appliance.id ? { ...item, quantity: event.target.value } : item))} placeholder="Qty" required aria-label={`Appliance ${index + 1} quantity`} />
                </label>
                <span className="sizing-appliance-usage" title={APPLIANCE_ENERGY_PROFILES.find(profile => profile.name === appliance.name)?.basis}>
                  ≈ {number((APPLIANCE_ENERGY_PROFILES.find(profile => profile.name === appliance.name)?.monthlyKwhPerUnit ?? 0) * Number(appliance.quantity || 0))} kWh/mo
                </span>
                <button className="sizing-remove-appliance" type="button" onClick={() => setAppliances(current => current.filter(item => item.id !== appliance.id))} aria-label={`Remove appliance ${index + 1}`} title="Remove appliance"><Trash2 size={15} /></button>
              </div>)}
            </div>}
            <button className="sizing-add-appliance" type="button" onClick={() => setAppliances(current => [...current, {
              id: crypto.randomUUID(), name: 'AC', customName: '', quantity: '1'
            }])}><Plus size={15} /> Add Appliance</button>
            <small>Typical usage profiles are applied automatically; actual use and appliance efficiency may differ. Hover an appliance estimate to see its assumptions.</small>
          </fieldset>

          <label className="sizing-field">
            <span>Electricity Unit Price</span>
            <span className="sizing-unit-input"><input type="number" min="0.01" max="1000000" step="any" value={form.unitPrice} onChange={event => update('unitPrice', event.target.value)} placeholder="e.g. 8.50" required /><span>₹ / unit</span></span>
          </label>
          <label className="sizing-field">
            <span>Connection Type</span>
            <select value={form.connectionType} onChange={event => update('connectionType', event.target.value as SizingForm['connectionType'])}>
              <option value="residential">Residential</option>
              <option value="non-residential">Commercial / other</option>
            </select>
          </label>
          <label className="sizing-field sizing-field-wide">
            <span>Subsidy Region Category</span>
            <select value={form.subsidyRegion} onChange={event => update('subsidyRegion', event.target.value as SizingForm['subsidyRegion'])}>
              <option value="standard">Standard states / UTs</option>
              <option value="special">Special states / UTs (verify current scheme list)</option>
            </select>
            <small>Used only for an indicative central residential subsidy estimate; final amount is confirmed by the scheme portal and DISCOM.</small>
          </label>
          <label className="sizing-field">
            <span>Usable Roof Area</span>
            <span className="sizing-unit-input"><input type="number" min="0" step="any" value={form.roofArea} onChange={event => update('roofArea', event.target.value)} placeholder="e.g. 860" required /><span>sq ft</span></span>
          </label>

          <label className="sizing-field">
            <span><Compass size={14} /> Roof Orientation</span>
            <select value={form.orientation} onChange={event => update('orientation', event.target.value as SizingForm['orientation'])}>
              <option value="south">South</option>
              <option value="southeast">Southeast</option>
              <option value="southwest">Southwest</option>
              <option value="east">East</option>
              <option value="west">West</option>
              <option value="north">North</option>
            </select>
          </label>
          <label className="sizing-field">
            <span>Panel Tilt</span>
            <span className="sizing-unit-input"><input type="number" min="0" max="90" step="1" value={form.tilt} onChange={event => update('tilt', event.target.value)} required /><span>degrees</span></span>
          </label>
          <label className="sizing-field sizing-field-wide">
            <span>Shading Level</span>
            <select value={form.shading} onChange={event => update('shading', event.target.value as SizingForm['shading'])}>
              <option value="low">Low · minimal shading</option>
              <option value="medium">Medium · partial shading</option>
              <option value="high">High · significant shading</option>
            </select>
          </label>
        </div>

        {error && <p className="sizing-error" role="alert"><AlertTriangle size={15} /> {error}</p>}
        <button className="sizing-submit" type="submit"><Zap size={16} /> Calculate preliminary size <ArrowRight size={16} /></button>
        <p className="sizing-form-note">No customer information is saved by this estimator.</p>
      </form>

      <section className={`sizing-result-card ${result ? 'has-sizing-result' : ''}`} aria-live="polite">
        {result ? <SizingResult
          result={result}
          customerName={resultCustomer}
          averageMonthlyBill={Number(form.averageMonthlyBill)}
          unitPrice={Number(form.unitPrice)}
          monthlyUnits={Number(form.monthlyUnits)}
          sanctionedLoad={Number(form.sanctionedLoad)}
          appliances={appliances.map(appliance => ({
            name: appliance.name === 'Other' ? appliance.customName.trim() : appliance.name,
            profileName: appliance.name,
            quantity: Number(appliance.quantity)
          }))}
          applianceCount={appliances.reduce((total, appliance) => total + Number(appliance.quantity || 0), 0)}
          onCreateQuotation={() => navigate('/quotations/new', { state: {
            customerName: resultCustomer,
            location: result.resourceProfile.city,
            systemSizeKw: result.recommendedCapacityKwp,
            assessment: {
              location: result.resourceProfile.city,
              annualGenerationKwh: result.annualGenerationKwh,
              monthlyGenerationKwh: result.monthlyGenerationKwh,
              annualBillSavings: result.annualBillSavings,
              electricityOffsetPercent: result.electricityOffsetPercent,
              panelCount: result.panelCount,
              roofAreaSqFt: Number(form.roofArea)
            }
          } })}
        /> : <SizingEmptyState />}
      </section>
    </div>

    <p className="sizing-engine-note">Resource and PV performance assumptions are configurable in the sizing model and can be replaced by a PVWatts or India-specific solar-resource provider.</p>
  </div>;
}

function SizingEmptyState() {
  return <div className="sizing-empty-state">
    <span className="sizing-empty-icon"><Sun size={23} /></span>
    <h2>Your sizing estimate will appear here</h2>
    <p>Enter the monthly bill, unit price, city and roof conditions, then calculate to see the recommended PV system. Appliances can improve the demand cross-check.</p>
    <div className="sizing-empty-list">
      <span><Check size={13} /> Location-specific solar resource</span>
      <span><Check size={13} /> Orientation, tilt and shading adjustments</span>
      <span><Check size={13} /> System losses and bill offset estimate</span>
    </div>
    <small>All outputs are preliminary engineering estimates.</small>
  </div>;
}

function SizingResult({ result, customerName, averageMonthlyBill, unitPrice, monthlyUnits, sanctionedLoad, appliances, applianceCount, onCreateQuotation }: {
  result: SolarSizingResult;
  customerName: string;
  averageMonthlyBill: number;
  unitPrice: number;
  monthlyUnits: number;
  sanctionedLoad: number;
  appliances: ApplianceUsage[];
  applianceCount: number;
  onCreateQuotation: () => void;
}) {
  return <div className="sizing-result-content">
    <div className="sizing-result-heading">
      <div><span className="result-kicker">PRELIMINARY DESIGN ESTIMATE</span><h2>Recommended PV system</h2><p>{customerName} · {result.resourceProfile.city}</p></div>
      <span className="sizing-result-symbol"><Sun size={20} /></span>
    </div>

    <div className="recommended-capacity">
      <span>Recommended system size</span>
      <strong>{number(result.recommendedCapacityKwp, 2)} <small>kWp</small></strong>
      <p>Energy requirement: {number(result.requiredCapacityKwp, 2)} kWp · {result.panelCount} × {result.panelPowerWp} Wp panels · {number(sanctionedLoad)} kW sanctioned load</p>
    </div>

    <div className="sizing-result-metrics">
      <ResultMetric label="Monthly units consumed" value={`${Math.round(result.monthlyUnitsConsumed).toLocaleString('en-IN')} units`} />
      <ResultMetric label="Annual generation" value={`${Math.round(result.annualGenerationKwh).toLocaleString('en-IN')} kWh`} />
      <ResultMetric label="Average monthly generation" value={`${Math.round(result.monthlyGenerationKwh).toLocaleString('en-IN')} kWh`} />
      <ResultMetric label="Electricity offset" value={`${number(result.electricityOffsetPercent)}%`} />
      <ResultMetric label="Estimated roof area required" value={`${number(result.roofAreaRequiredM2 * SQFT_PER_M2)} sq ft`} />
    </div>

    {result.capacityLimitedBySanctionedLoad && <div className="roof-fit-notice roof-fit-warning">
      <AlertTriangle size={15} />
      <span>The energy-based system requirement exceeds the entered sanctioned load. Recommendation is capped below {number(sanctionedLoad)} kW; confirm permissible capacity with the DISCOM before installation.</span>
    </div>}

    <div className={`roof-fit-notice ${result.roofAreaSufficient ? 'roof-fit-ok' : 'roof-fit-warning'}`}>
      {result.roofAreaSufficient ? <Check size={15} /> : <AlertTriangle size={15} />}
      <span>{result.roofAreaSufficient
        ? `Estimated roof area required fits within the available ${number(result.roofAreaAvailableM2 * SQFT_PER_M2)} sq ft.`
        : `Estimated roof area required is ${number(result.roofAreaRequiredM2 * SQFT_PER_M2)} sq ft; only ${number(result.roofAreaAvailableM2 * SQFT_PER_M2)} sq ft was entered.`}</span>
    </div>

    <section className="bill-comparison">
      <div className="comparison-heading"><div><h3>Before Solar vs After Solar</h3><p>Estimated average monthly electricity bill</p></div><span>₹ / month</span></div>
      <div className="comparison-bars">
        <ComparisonBar label="Before solar" value={result.monthlyBillBeforeSolar} max={result.monthlyBillBeforeSolar} tone="before" />
        <ComparisonBar label="After solar" value={result.monthlyBillAfterSolar} max={result.monthlyBillBeforeSolar} tone="after" />
      </div>
      <div className="monthly-savings"><span>Estimated monthly electricity savings</span><strong>{currency(result.monthlyBillSavings)}</strong></div>
    </section>

    <div className="annual-savings-row"><span><span className="annual-savings-icon"><Zap size={14} /></span>Estimated annual bill savings</span><strong>{currency(result.annualBillSavings)}</strong></div>

    <section className="sizing-financial-estimate">
      <h3>Cost, subsidy & payback estimate</h3>
      <div><span>Estimated installed system cost <small>at {currency(DEFAULT_INSTALLATION_COST_PER_KWP_INR)}/kWp</small></span><strong>{currency(result.installationCostInr)}</strong></div>
      <div><span>Indicative central subsidy</span><strong>{result.subsidyEligible ? currency(result.estimatedSubsidyInr) : 'Not estimated'}</strong></div>
      <div><span>Estimated cost after subsidy</span><strong>{currency(result.netInstallationCostInr)}</strong></div>
      <div><span>Simple payback after subsidy</span><strong>{result.paybackYears === null ? 'Unavailable' : `${number(result.paybackYears, 1)} years`}</strong></div>
      <p>{result.subsidyEligibilityReason} The indicative CFA uses {result.subsidyRegion === 'special' ? '₹33,000/kW for the first 2 kW and ₹19,800 for the next kW' : '₹30,000/kW for the first 2 kW and ₹18,000 for the next kW'}, capped at 3 kW / {currency(result.subsidyCapInr)}. It is not guaranteed. Confirm applicant, meter, vendor, commissioning and current scheme rules on the <a href="https://pmsuryaghar.gov.in/" target="_blank" rel="noreferrer">National Rooftop Solar Portal</a>.</p>
      <p>Cost is a preliminary turnkey benchmark, not a vendor quote. Actual installed price varies by location, equipment, roof work, taxes and DISCOM requirements.</p>
    </section>

    <section className="sizing-why-summary">
      <h3>Why this size?</h3>
      <p>The estimate starts with your recorded use of {number(monthlyUnits)} units/month; bill ÷ unit price implies {number(averageMonthlyBill / unitPrice)} units/month as a cross-check. {applianceCount > 0 ? `The listed ${applianceCount} appliance${applianceCount === 1 ? '' : 's'} model about ${number(result.applianceMonthlyConsumptionKwh)} units/month from typical usage profiles. Metered units and bill are weighted more strongly than generic appliance profiles, which are uncertainty-weighted and bounded to avoid outliers.` : 'No appliances were listed, so appliance profiles do not affect the estimate.'} The resulting energy-based size is checked against the {number(sanctionedLoad)} kW sanctioned load and available roof, then adjusted for {result.resourceProfile.city} solar resource, roof orientation, tilt, shading, and modeled system losses.
      </p>
      <div className="sizing-why-energy"><span>Reconciled energy requirement</span><strong>{Math.round(result.estimatedMonthlyConsumptionKwh).toLocaleString('en-IN')} kWh / month</strong></div>
    </section>

    <details className="pv-assumptions">
      <summary>PV resource and performance assumptions</summary>
      <div className="assumption-row"><span>Annual plane-of-array irradiation · {result.resourceProfile.city}</span><strong>{number(result.annualPlaneOfArrayIrradiationKwhM2, 0)} kWh/m²/year</strong></div>
      <div className="assumption-row"><span>Orientation / tilt factors</span><strong>{number(result.orientationFactor * 100)}% / {number(result.tiltFactor * 100)}%</strong></div>
      <div className="assumption-row"><span>Combined system performance ratio</span><strong>{number(result.performanceRatio * 100)}%</strong></div>
      <div className="assumption-row"><span>Specific PV yield</span><strong>{number(result.specificYieldKwhPerKwp, 0)} kWh/kWp/year</strong></div>
      <div className="assumption-row"><span>Monthly units entered</span><strong>{Math.round(monthlyUnits).toLocaleString('en-IN')} units</strong></div>
      <div className="assumption-row"><span>Sanctioned load constraint</span><strong>{number(sanctionedLoad)} kW</strong></div>
      <div className="assumption-row"><span>Installed cost benchmark</span><strong>{currency(DEFAULT_INSTALLATION_COST_PER_KWP_INR)}/kWp</strong></div>
      {applianceCount > 0 && <div className="assumption-row"><span>Appliance profile influence</span><strong>{number(result.applianceEstimateWeight * 100)}% of demand estimate</strong></div>}
      {appliances.map(appliance => {
        const profile = APPLIANCE_ENERGY_PROFILES.find(item => item.name === (appliance.profileName ?? appliance.name));
        return profile && <div className="assumption-row" key={`${appliance.name}-${profile.name}`}><span>{appliance.quantity} × {appliance.name} profile basis</span><strong>{profile.basis}</strong></div>;
      })}
      <div className="assumption-losses">Performance ratio accounts for configured soiling, temperature, inverter, wiring/other and availability losses; shading is modeled separately.</div>
      <p>City-level resource figures are configurable preliminary estimates, not a live solar-resource API result.</p>
    </details>

    <div className="sizing-disclaimer"><AlertTriangle size={15} /><p>Preliminary estimate only. Final system size must be validated through site survey, electrical/load constraints, utility/DISCOM rules and detailed engineering design.</p></div>
    <button className="sizing-create-quotation" type="button" onClick={onCreateQuotation}><FileText size={16} /> Create quotation <ArrowRight size={15} /></button>
  </div>;
}

function ResultMetric({ label, value }: { label: string; value: string }) {
  return <div className="sizing-result-metric"><span>{label}</span><strong>{value}</strong></div>;
}

function ComparisonBar({ label, value, max, tone }: { label: string; value: number; max: number; tone: 'before' | 'after' }) {
  const width = max > 0 ? Math.max(value > 0 ? 3 : 0, (value / max) * 100) : 0;
  return <div className="comparison-bar-row">
    <span>{label}</span>
    <span className="comparison-track"><i className={tone} style={{ width: `${width}%` }} /></span>
    <strong>{currency(value)}</strong>
  </div>;
}
