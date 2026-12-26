export type RoofOrientation = 'south' | 'southeast' | 'southwest' | 'east' | 'west' | 'north';
export type ShadingLevel = 'low' | 'medium' | 'high';

export interface ApplianceUsage {
  name: string;
  profileName?: string;
  quantity: number;
}

export interface SolarSizingInput {
  annualConsumptionKwh?: number;
  monthlyConsumptionKwh?: number;
  monthlyUnitsConsumed?: number;
  sanctionedLoadKw?: number;
  averageMonthlyBillInr?: number;
  appliances?: ApplianceUsage[];
  tariffPerKwh: number;
  installationCostPerKwpInr?: number;
  connectionType?: 'residential' | 'non-residential';
  subsidyRegion?: 'standard' | 'special';
  roofAreaM2: number;
  location: string;
  orientation: RoofOrientation;
  tiltDegrees: number;
  shading: ShadingLevel;
}

export interface SolarResourceProfile {
  city: string;
  aliases: string[];
  latitudeDegrees: number;
  annualPlaneOfArrayIrradiationKwhM2: number;
}

export interface PvPerformanceModel {
  panelPowerWp: number;
  roofAreaM2PerKwp: number;
  systemLosses: {
    soiling: number;
    temperature: number;
    inverter: number;
    wiringAndOther: number;
    availability: number;
  };
  orientationFactors: Record<RoofOrientation, number>;
  shadingFactors: Record<ShadingLevel, number>;
  tiltPenaltyPerDegree: number;
  minimumTiltFactor: number;
}

export interface ApplianceEnergyProfile {
  name: string;
  monthlyKwhPerUnit: number;
  basis: string;
}

const BILL_CONSUMPTION_RELATIVE_UNCERTAINTY = 0.15;
const APPLIANCE_PROFILE_RELATIVE_UNCERTAINTY = 0.5;
const APPLIANCE_OUTLIER_LIMIT = 0.5;

export const APPLIANCE_ENERGY_PROFILES: ApplianceEnergyProfile[] = [
  { name: 'AC', monthlyKwhPerUnit: 180, basis: '1.2 kW average input × 5 h/day × 30 days' },
  { name: 'Refrigerator', monthlyKwhPerUnit: 45, basis: '1.5 kWh/day average cycling load × 30 days' },
  { name: 'Washing Machine', monthlyKwhPerUnit: 10, basis: '0.5 kWh/cycle × 20 cycles/month' },
  { name: 'Geyser', monthlyKwhPerUnit: 30, basis: '2 kW × 0.5 h/day × 30 days' },
  { name: 'Fan', monthlyKwhPerUnit: 13.2, basis: '55 W × 8 h/day × 30 days' },
  { name: 'Lights', monthlyKwhPerUnit: 9, basis: '60 W combined × 5 h/day × 30 days' },
  { name: 'TV', monthlyKwhPerUnit: 10.8, basis: '90 W × 4 h/day × 30 days' },
  { name: 'Water Pump', monthlyKwhPerUnit: 11.25, basis: '750 W × 0.5 h/day × 30 days' },
  { name: 'Computer', monthlyKwhPerUnit: 27, basis: '150 W × 6 h/day × 30 days' },
  { name: 'EV Charger', monthlyKwhPerUnit: 210, basis: '7 kW × 1 h/day × 30 days' },
  { name: 'Other', monthlyKwhPerUnit: 12, basis: '100 W × 4 h/day × 30 days; generic placeholder' }
];

export const INDIA_SOLAR_RESOURCE_PROFILES: SolarResourceProfile[] = [
  { city: 'Ahmedabad', aliases: ['ahmedabad'], latitudeDegrees: 23.0, annualPlaneOfArrayIrradiationKwhM2: 2050 },
  { city: 'Bengaluru', aliases: ['bengaluru', 'bangalore'], latitudeDegrees: 13.0, annualPlaneOfArrayIrradiationKwhM2: 1850 },
  { city: 'Bhopal', aliases: ['bhopal'], latitudeDegrees: 23.3, annualPlaneOfArrayIrradiationKwhM2: 1900 },
  { city: 'Bhubaneswar', aliases: ['bhubaneswar'], latitudeDegrees: 20.3, annualPlaneOfArrayIrradiationKwhM2: 1800 },
  { city: 'Chandigarh', aliases: ['chandigarh'], latitudeDegrees: 30.7, annualPlaneOfArrayIrradiationKwhM2: 1800 },
  { city: 'Chennai', aliases: ['chennai'], latitudeDegrees: 13.1, annualPlaneOfArrayIrradiationKwhM2: 1900 },
  { city: 'Coimbatore', aliases: ['coimbatore'], latitudeDegrees: 11.0, annualPlaneOfArrayIrradiationKwhM2: 1900 },
  { city: 'Delhi', aliases: ['delhi', 'new delhi', 'ncr'], latitudeDegrees: 28.6, annualPlaneOfArrayIrradiationKwhM2: 1800 },
  { city: 'Guwahati', aliases: ['guwahati'], latitudeDegrees: 26.1, annualPlaneOfArrayIrradiationKwhM2: 1550 },
  { city: 'Hyderabad', aliases: ['hyderabad'], latitudeDegrees: 17.4, annualPlaneOfArrayIrradiationKwhM2: 1950 },
  { city: 'Indore', aliases: ['indore'], latitudeDegrees: 22.7, annualPlaneOfArrayIrradiationKwhM2: 1950 },
  { city: 'Jaipur', aliases: ['jaipur'], latitudeDegrees: 26.9, annualPlaneOfArrayIrradiationKwhM2: 2050 },
  { city: 'Kochi', aliases: ['kochi', 'cochin'], latitudeDegrees: 10.0, annualPlaneOfArrayIrradiationKwhM2: 1600 },
  { city: 'Kolkata', aliases: ['kolkata', 'calcutta'], latitudeDegrees: 22.6, annualPlaneOfArrayIrradiationKwhM2: 1600 },
  { city: 'Lucknow', aliases: ['lucknow'], latitudeDegrees: 26.8, annualPlaneOfArrayIrradiationKwhM2: 1750 },
  { city: 'Mumbai', aliases: ['mumbai', 'bombay'], latitudeDegrees: 19.1, annualPlaneOfArrayIrradiationKwhM2: 1650 },
  { city: 'Nagpur', aliases: ['nagpur'], latitudeDegrees: 21.1, annualPlaneOfArrayIrradiationKwhM2: 1950 },
  { city: 'Pune', aliases: ['pune'], latitudeDegrees: 18.5, annualPlaneOfArrayIrradiationKwhM2: 1800 },
  { city: 'Surat', aliases: ['surat'], latitudeDegrees: 21.2, annualPlaneOfArrayIrradiationKwhM2: 1950 },
  { city: 'Thiruvananthapuram', aliases: ['thiruvananthapuram', 'trivandrum'], latitudeDegrees: 8.5, annualPlaneOfArrayIrradiationKwhM2: 1650 },
  { city: 'Varanasi', aliases: ['varanasi', 'banaras'], latitudeDegrees: 25.3, annualPlaneOfArrayIrradiationKwhM2: 1750 },
  { city: 'Visakhapatnam', aliases: ['visakhapatnam', 'vizag'], latitudeDegrees: 17.7, annualPlaneOfArrayIrradiationKwhM2: 1800 }
];

export const DEFAULT_PV_PERFORMANCE_MODEL: PvPerformanceModel = {
  panelPowerWp: 550,
  roofAreaM2PerKwp: 8,
  systemLosses: {
    soiling: 0.03,
    temperature: 0.08,
    inverter: 0.03,
    wiringAndOther: 0.03,
    availability: 0.02
  },
  orientationFactors: {
    south: 1,
    southeast: 0.97,
    southwest: 0.97,
    east: 0.88,
    west: 0.88,
    north: 0.72
  },
  shadingFactors: {
    low: 0.97,
    medium: 0.84,
    high: 0.65
  },
  tiltPenaltyPerDegree: 0.003,
  minimumTiltFactor: 0.75
};

export interface SolarSizingResult {
  resourceProfile: SolarResourceProfile;
  annualPlaneOfArrayIrradiationKwhM2: number;
  orientationFactor: number;
  tiltFactor: number;
  performanceRatio: number;
  specificYieldKwhPerKwp: number;
  requiredCapacityKwp: number;
  estimatedMonthlyConsumptionKwh: number;
  applianceMonthlyConsumptionKwh: number;
  applianceEstimateWeight: number;
  monthlyUnitsConsumed: number;
  sanctionedLoadKw?: number;
  capacityLimitedBySanctionedLoad: boolean;
  recommendedCapacityKwp: number;
  annualGenerationKwh: number;
  monthlyGenerationKwh: number;
  electricityOffsetPercent: number;
  panelPowerWp: number;
  monthlyBillSavings: number;
  annualBillSavings: number;
  monthlyBillBeforeSolar: number;
  monthlyBillAfterSolar: number;
  panelCount: number;
  roofAreaAvailableM2: number;
  roofAreaRequiredM2: number;
  roofAreaSufficient: boolean;
  installationCostInr: number;
  estimatedSubsidyInr: number;
  subsidyCapInr: number;
  subsidyRegion: 'standard' | 'special';
  subsidyEligible: boolean;
  subsidyEligibilityReason: string;
  netInstallationCostInr: number;
  paybackYears: number | null;
}

export const DEFAULT_INSTALLATION_COST_PER_KWP_INR = 65_000;
export const PM_SURYA_GHAR_SUBSIDY = {
  standard: { firstTwoKwPerKw: 30_000, thirdKw: 18_000, maximum: 78_000 },
  special: { firstTwoKwPerKw: 33_000, thirdKw: 19_800, maximum: 85_800 }
} as const;

export class SolarResourceUnavailableError extends Error {
  constructor(location: string) {
    super(`Solar resource data is not configured for "${location}". Select a listed city or connect a solar-resource provider.`);
    this.name = 'SolarResourceUnavailableError';
  }
}

export interface SolarResourceProvider {
  getProfile(location: string): SolarResourceProfile | undefined;
}

export class ConfiguredCityResourceProvider implements SolarResourceProvider {
  constructor(private readonly profiles: SolarResourceProfile[] = INDIA_SOLAR_RESOURCE_PROFILES) {}

  getProfile(location: string): SolarResourceProfile | undefined {
    const normalizedLocation = normalizeLocation(location);
    return this.profiles.find(profile =>
      profile.aliases.some(alias => normalizeLocation(alias) === normalizedLocation)
    );
  }
}

export function calculateSolarSizing(
  input: SolarSizingInput,
  resourceProvider: SolarResourceProvider = new ConfiguredCityResourceProvider(),
  model: PvPerformanceModel = DEFAULT_PV_PERFORMANCE_MODEL
): SolarSizingResult {
  assertNonNegativeFinite(input.tariffPerKwh, 'Electricity tariff');
  assertNonNegativeFinite(input.roofAreaM2, 'Roof area');
  if (input.monthlyUnitsConsumed !== undefined) assertPositiveFinite(input.monthlyUnitsConsumed, 'Monthly units consumed');
  if (input.sanctionedLoadKw !== undefined) assertPositiveFinite(input.sanctionedLoadKw, 'Sanctioned load');
  const installationCostPerKwpInr = input.installationCostPerKwpInr ?? DEFAULT_INSTALLATION_COST_PER_KWP_INR;
  assertPositiveFinite(installationCostPerKwpInr, 'Installation cost per kWp');
  if (installationCostPerKwpInr > 10_000_000) throw new RangeError('Installation cost per kWp cannot exceed ₹10,000,000.');
  const averageMonthlyBillInr = input.averageMonthlyBillInr ?? 0;
  assertNonNegativeFinite(averageMonthlyBillInr, 'Average monthly electricity bill');
  if (averageMonthlyBillInr > 1_000_000_000) throw new RangeError('Average monthly electricity bill cannot exceed ₹1,000,000,000.');
  const appliances = input.appliances ?? [];
  for (const appliance of appliances) {
    if (!appliance.name.trim() || !APPLIANCE_ENERGY_PROFILES.some(profile => profile.name === (appliance.profileName ?? appliance.name))) {
      throw new RangeError(`Appliance type "${appliance.name}" is not supported.`);
    }
    if (!Number.isInteger(appliance.quantity) || appliance.quantity <= 0 || appliance.quantity > 1000) {
      throw new RangeError(`Quantity for ${appliance.name} must be a whole number between 1 and 1,000.`);
    }
  }
  if (input.annualConsumptionKwh !== undefined) assertPositiveFinite(input.annualConsumptionKwh, 'Annual electricity consumption');
  if (input.monthlyConsumptionKwh !== undefined) assertNonNegativeFinite(input.monthlyConsumptionKwh, 'Monthly electricity consumption');
  if (averageMonthlyBillInr > 0 && input.tariffPerKwh <= 0) {
    throw new RangeError('Unit price must be greater than zero when an electricity bill is entered.');
  }
  if (input.connectionType !== undefined && input.connectionType !== 'residential' && input.connectionType !== 'non-residential') {
    throw new RangeError('Select a supported electricity connection type.');
  }
  if (input.subsidyRegion !== undefined && input.subsidyRegion !== 'standard' && input.subsidyRegion !== 'special') {
    throw new RangeError('Select a supported subsidy region category.');
  }
  if (input.annualConsumptionKwh === undefined && input.monthlyConsumptionKwh === undefined && input.monthlyUnitsConsumed === undefined && averageMonthlyBillInr <= 0 && appliances.length === 0) {
    throw new RangeError('Enter monthly units consumed, a monthly bill and unit price, or add at least one appliance.');
  }
  if (!Number.isFinite(input.tiltDegrees) || input.tiltDegrees < 0 || input.tiltDegrees > 90) {
    throw new RangeError('Tilt must be between 0 and 90 degrees.');
  }

  const profile = resourceProvider.getProfile(input.location);
  if (!profile) throw new SolarResourceUnavailableError(input.location);

  const orientationFactor = model.orientationFactors[input.orientation];
  const shadingFactor = model.shadingFactors[input.shading];
  if (!orientationFactor || !shadingFactor) throw new RangeError('The selected roof configuration is not supported.');

  const tiltFactor = Math.max(
    model.minimumTiltFactor,
    1 - Math.abs(input.tiltDegrees - profile.latitudeDegrees) * model.tiltPenaltyPerDegree
  );
  const performanceRatio = Object.values(model.systemLosses).reduce((ratio, loss) => ratio * (1 - loss), 1);
  const specificYieldKwhPerKwp =
    profile.annualPlaneOfArrayIrradiationKwhM2 *
    orientationFactor *
    tiltFactor *
    shadingFactor *
    performanceRatio;

  if (!Number.isFinite(specificYieldKwhPerKwp) || specificYieldKwhPerKwp <= 0) {
    throw new RangeError('The PV performance model did not produce a valid annual yield.');
  }

  const applianceMonthlyConsumptionKwh = appliances.reduce((total, appliance) => {
    const profile = APPLIANCE_ENERGY_PROFILES.find(item => item.name === (appliance.profileName ?? appliance.name));
    return total + appliance.quantity * (profile?.monthlyKwhPerUnit ?? 0);
  }, 0);
  const measuredConsumptionEstimates = [
    ...(input.monthlyUnitsConsumed !== undefined ? [input.monthlyUnitsConsumed] : []),
    ...(input.monthlyConsumptionKwh !== undefined ? [input.monthlyConsumptionKwh] : []),
    ...(input.annualConsumptionKwh !== undefined ? [input.annualConsumptionKwh / 12] : []),
    ...(input.tariffPerKwh > 0 && averageMonthlyBillInr > 0 ? [averageMonthlyBillInr / input.tariffPerKwh] : [])
  ].filter((value, index, values) =>
    values.findIndex(previous => Math.abs(previous - value) <= Math.max(0.01, Math.abs(value) * 1e-6)) === index
  ).sort((left, right) => left - right);
  const middle = Math.floor(measuredConsumptionEstimates.length / 2);
  const measuredMonthlyConsumptionKwh = measuredConsumptionEstimates.length === 0
    ? undefined
    : measuredConsumptionEstimates.length % 2
      ? measuredConsumptionEstimates[middle]
      : (measuredConsumptionEstimates[middle - 1] + measuredConsumptionEstimates[middle]) / 2;
  const billEstimate = input.tariffPerKwh > 0 && averageMonthlyBillInr > 0
    ? averageMonthlyBillInr / input.tariffPerKwh
    : undefined;
  const billEstimatePrecision = billEstimate === undefined ? 0 : 1 / (BILL_CONSUMPTION_RELATIVE_UNCERTAINTY ** 2);
  const hasRecordedUnits = input.monthlyUnitsConsumed !== undefined ||
    input.monthlyConsumptionKwh !== undefined ||
    input.annualConsumptionKwh !== undefined;
  const unitsPrecision = hasRecordedUnits ? 1 / (0.1 ** 2) : 0;
  const appliancePrecision = 1 / (APPLIANCE_PROFILE_RELATIVE_UNCERTAINTY ** 2);
  const applianceEstimateWeight = appliances.length === 0
    ? 0
    : measuredMonthlyConsumptionKwh === undefined
      ? 1
      : appliancePrecision / (unitsPrecision + billEstimatePrecision + appliancePrecision);
  const boundedApplianceEstimate = measuredMonthlyConsumptionKwh === undefined
    ? applianceMonthlyConsumptionKwh
    : Math.min(
      Math.max(applianceMonthlyConsumptionKwh, measuredMonthlyConsumptionKwh * APPLIANCE_OUTLIER_LIMIT),
      measuredMonthlyConsumptionKwh * (1 + APPLIANCE_OUTLIER_LIMIT)
    );
  const energyEstimates = [
    ...(input.monthlyUnitsConsumed !== undefined ? [{ value: input.monthlyUnitsConsumed, precision: unitsPrecision }] : []),
    ...(input.monthlyConsumptionKwh !== undefined ? [{ value: input.monthlyConsumptionKwh, precision: unitsPrecision }] : []),
    ...(input.annualConsumptionKwh !== undefined ? [{ value: input.annualConsumptionKwh / 12, precision: unitsPrecision }] : []),
    ...(billEstimate !== undefined ? [{ value: billEstimate, precision: billEstimatePrecision }] : []),
    ...(appliances.length > 0 ? [{ value: boundedApplianceEstimate, precision: appliancePrecision }] : [])
  ].filter(estimate => estimate.value > 0)
    .filter((estimate, index, estimates) => estimates.findIndex(previous =>
      Math.abs(previous.value - estimate.value) <= Math.max(0.01, Math.abs(estimate.value) * 1e-6)
    ) === index);
  const totalPrecision = energyEstimates.reduce((sum, estimate) => sum + estimate.precision, 0);
  const estimatedMonthlyConsumptionKwh = energyEstimates.length
    ? Math.exp(energyEstimates.reduce((sum, estimate) => sum + Math.log(estimate.value) * estimate.precision, 0) / totalPrecision)
    : 0;
  const estimatedAnnualConsumptionKwh = estimatedMonthlyConsumptionKwh * 12;
  if (!Number.isFinite(estimatedAnnualConsumptionKwh) || estimatedAnnualConsumptionKwh <= 0) {
    throw new RangeError('The combined energy estimates must produce a valid annual electricity requirement.');
  }
  const requiredCapacityKwp = estimatedAnnualConsumptionKwh / specificYieldKwhPerKwp;
  const energyBasedPanelCount = Math.ceil((requiredCapacityKwp * 1000) / model.panelPowerWp);
  const energyBasedCapacityKwp = (energyBasedPanelCount * model.panelPowerWp) / 1000;
  const capacityLimitedBySanctionedLoad = input.sanctionedLoadKw !== undefined && energyBasedCapacityKwp > input.sanctionedLoadKw;
  const panelCount = capacityLimitedBySanctionedLoad
    ? Math.floor(((input.sanctionedLoadKw ?? 0) * 1000) / model.panelPowerWp)
    : energyBasedPanelCount;
  const recommendedCapacityKwp = (panelCount * model.panelPowerWp) / 1000;
  if (recommendedCapacityKwp <= 0) throw new RangeError('Sanctioned load is below the minimum modeled panel capacity.');
  const annualGenerationKwh = recommendedCapacityKwp * specificYieldKwhPerKwp;
  const monthlyGenerationKwh = annualGenerationKwh / 12;
  const offsetKwhPerMonth = Math.min(estimatedMonthlyConsumptionKwh, monthlyGenerationKwh);
  const monthlyBillBeforeSolar = averageMonthlyBillInr || (input.monthlyUnitsConsumed ?? estimatedMonthlyConsumptionKwh) * input.tariffPerKwh;
  const monthlyBillSavings = Math.min(offsetKwhPerMonth * input.tariffPerKwh, monthlyBillBeforeSolar);
  const annualBillSavings = monthlyBillSavings * 12;
  const roofAreaRequiredM2 = recommendedCapacityKwp * model.roofAreaM2PerKwp;
  const installationCostInr = recommendedCapacityKwp * installationCostPerKwpInr;
  const subsidyRegion = input.subsidyRegion ?? 'standard';
  const subsidyRates = PM_SURYA_GHAR_SUBSIDY[subsidyRegion];
  const subsidyEligible = (input.connectionType ?? 'residential') === 'residential';
  const subsidyEligibilityReason = subsidyEligible
    ? 'Indicative central CFA estimate for residential grid-connected rooftop solar; final eligibility and sanctioned-load limits are confirmed by the DISCOM and National Portal.'
    : 'The modeled central residential CFA does not apply to non-residential connections; check for separate state or utility programmes.';
  const estimatedSubsidyInr = subsidyEligible
    ? Math.min(
      subsidyRates.maximum,
      Math.min(recommendedCapacityKwp, 2) * subsidyRates.firstTwoKwPerKw +
      Math.max(0, Math.min(recommendedCapacityKwp - 2, 1)) * subsidyRates.thirdKw
    )
    : 0;
  const netInstallationCostInr = Math.max(0, installationCostInr - estimatedSubsidyInr);

  return {
    resourceProfile: profile,
    annualPlaneOfArrayIrradiationKwhM2: profile.annualPlaneOfArrayIrradiationKwhM2,
    orientationFactor,
    tiltFactor,
    performanceRatio,
    specificYieldKwhPerKwp,
    requiredCapacityKwp,
    estimatedMonthlyConsumptionKwh,
    applianceMonthlyConsumptionKwh,
    applianceEstimateWeight,
    monthlyUnitsConsumed: input.monthlyUnitsConsumed ?? input.monthlyConsumptionKwh ?? estimatedMonthlyConsumptionKwh,
    ...(input.sanctionedLoadKw !== undefined ? { sanctionedLoadKw: input.sanctionedLoadKw } : {}),
    capacityLimitedBySanctionedLoad,
    recommendedCapacityKwp,
    annualGenerationKwh,
    monthlyGenerationKwh,
    electricityOffsetPercent: Math.min(100, (annualGenerationKwh / estimatedAnnualConsumptionKwh) * 100),
    panelPowerWp: model.panelPowerWp,
    monthlyBillSavings,
    annualBillSavings,
    monthlyBillBeforeSolar,
    monthlyBillAfterSolar: Math.max(0, monthlyBillBeforeSolar - monthlyBillSavings),
    panelCount,
    roofAreaAvailableM2: input.roofAreaM2,
    roofAreaRequiredM2,
    roofAreaSufficient: input.roofAreaM2 >= roofAreaRequiredM2,
    installationCostInr,
    estimatedSubsidyInr,
    subsidyCapInr: subsidyRates.maximum,
    subsidyRegion,
    subsidyEligible,
    subsidyEligibilityReason,
    netInstallationCostInr,
    paybackYears: annualBillSavings > 0 ? netInstallationCostInr / annualBillSavings : null
  };
}

function normalizeLocation(value: string): string {
  return value.trim().toLocaleLowerCase().replace(/\s+/g, ' ');
}

function assertPositiveFinite(value: number, label: string): void {
  if (!Number.isFinite(value) || value <= 0) throw new RangeError(`${label} must be greater than zero.`);
}

function assertNonNegativeFinite(value: number, label: string): void {
  if (!Number.isFinite(value) || value < 0) throw new RangeError(`${label} cannot be negative.`);
}
