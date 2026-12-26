// @ts-nocheck
/**
 * Fixed location lists for match filters.
 * Country codes are ISO 3166-1 alpha-2. Region codes are ISO 3166-2.
 * Only US, Canada, Australia, and the UK have subdivisions in this list.
 */

const MATCH_COUNTRY_LIST = [
  { code: "AF", name: "Afghanistan" },
  { code: "AL", name: "Albania" },
  { code: "DZ", name: "Algeria" },
  { code: "AD", name: "Andorra" },
  { code: "AO", name: "Angola" },
  { code: "AG", name: "Antigua and Barbuda" },
  { code: "AR", name: "Argentina" },
  { code: "AM", name: "Armenia" },
  { code: "AU", name: "Australia" },
  { code: "AT", name: "Austria" },
  { code: "AZ", name: "Azerbaijan" },
  { code: "BS", name: "Bahamas" },
  { code: "BH", name: "Bahrain" },
  { code: "BD", name: "Bangladesh" },
  { code: "BB", name: "Barbados" },
  { code: "BY", name: "Belarus" },
  { code: "BE", name: "Belgium" },
  { code: "BZ", name: "Belize" },
  { code: "BJ", name: "Benin" },
  { code: "BT", name: "Bhutan" },
  { code: "BO", name: "Bolivia" },
  { code: "BA", name: "Bosnia and Herzegovina" },
  { code: "BW", name: "Botswana" },
  { code: "BR", name: "Brazil" },
  { code: "BN", name: "Brunei" },
  { code: "BG", name: "Bulgaria" },
  { code: "BF", name: "Burkina Faso" },
  { code: "BI", name: "Burundi" },
  { code: "CV", name: "Cabo Verde" },
  { code: "KH", name: "Cambodia" },
  { code: "CM", name: "Cameroon" },
  { code: "CA", name: "Canada" },
  { code: "CF", name: "Central African Republic" },
  { code: "TD", name: "Chad" },
  { code: "CL", name: "Chile" },
  { code: "CN", name: "China" },
  { code: "CO", name: "Colombia" },
  { code: "KM", name: "Comoros" },
  { code: "CG", name: "Congo" },
  { code: "CR", name: "Costa Rica" },
  { code: "CI", name: "Cote d'Ivoire" },
  { code: "HR", name: "Croatia" },
  { code: "CU", name: "Cuba" },
  { code: "CY", name: "Cyprus" },
  { code: "CZ", name: "Czechia" },
  { code: "CD", name: "Democratic Republic of the Congo" },
  { code: "DK", name: "Denmark" },
  { code: "DJ", name: "Djibouti" },
  { code: "DM", name: "Dominica" },
  { code: "DO", name: "Dominican Republic" },
  { code: "EC", name: "Ecuador" },
  { code: "EG", name: "Egypt" },
  { code: "SV", name: "El Salvador" },
  { code: "GQ", name: "Equatorial Guinea" },
  { code: "ER", name: "Eritrea" },
  { code: "EE", name: "Estonia" },
  { code: "SZ", name: "Eswatini" },
  { code: "ET", name: "Ethiopia" },
  { code: "FJ", name: "Fiji" },
  { code: "FI", name: "Finland" },
  { code: "FR", name: "France" },
  { code: "GA", name: "Gabon" },
  { code: "GM", name: "Gambia" },
  { code: "GE", name: "Georgia" },
  { code: "DE", name: "Germany" },
  { code: "GH", name: "Ghana" },
  { code: "GR", name: "Greece" },
  { code: "GD", name: "Grenada" },
  { code: "GT", name: "Guatemala" },
  { code: "GN", name: "Guinea" },
  { code: "GW", name: "Guinea-Bissau" },
  { code: "GY", name: "Guyana" },
  { code: "HT", name: "Haiti" },
  { code: "HN", name: "Honduras" },
  { code: "HU", name: "Hungary" },
  { code: "IS", name: "Iceland" },
  { code: "IN", name: "India" },
  { code: "ID", name: "Indonesia" },
  { code: "IR", name: "Iran" },
  { code: "IQ", name: "Iraq" },
  { code: "IE", name: "Ireland" },
  { code: "IL", name: "Israel" },
  { code: "IT", name: "Italy" },
  { code: "JM", name: "Jamaica" },
  { code: "JP", name: "Japan" },
  { code: "JO", name: "Jordan" },
  { code: "KZ", name: "Kazakhstan" },
  { code: "KE", name: "Kenya" },
  { code: "KI", name: "Kiribati" },
  { code: "KW", name: "Kuwait" },
  { code: "KG", name: "Kyrgyzstan" },
  { code: "LA", name: "Laos" },
  { code: "LV", name: "Latvia" },
  { code: "LB", name: "Lebanon" },
  { code: "LS", name: "Lesotho" },
  { code: "LR", name: "Liberia" },
  { code: "LY", name: "Libya" },
  { code: "LI", name: "Liechtenstein" },
  { code: "LT", name: "Lithuania" },
  { code: "LU", name: "Luxembourg" },
  { code: "MG", name: "Madagascar" },
  { code: "MW", name: "Malawi" },
  { code: "MY", name: "Malaysia" },
  { code: "MV", name: "Maldives" },
  { code: "ML", name: "Mali" },
  { code: "MT", name: "Malta" },
  { code: "MH", name: "Marshall Islands" },
  { code: "MR", name: "Mauritania" },
  { code: "MU", name: "Mauritius" },
  { code: "MX", name: "Mexico" },
  { code: "FM", name: "Micronesia" },
  { code: "MD", name: "Moldova" },
  { code: "MC", name: "Monaco" },
  { code: "MN", name: "Mongolia" },
  { code: "ME", name: "Montenegro" },
  { code: "MA", name: "Morocco" },
  { code: "MZ", name: "Mozambique" },
  { code: "MM", name: "Myanmar" },
  { code: "NA", name: "Namibia" },
  { code: "NR", name: "Nauru" },
  { code: "NP", name: "Nepal" },
  { code: "NL", name: "Netherlands" },
  { code: "NZ", name: "New Zealand" },
  { code: "NI", name: "Nicaragua" },
  { code: "NE", name: "Niger" },
  { code: "NG", name: "Nigeria" },
  { code: "KP", name: "North Korea" },
  { code: "MK", name: "North Macedonia" },
  { code: "NO", name: "Norway" },
  { code: "OM", name: "Oman" },
  { code: "PK", name: "Pakistan" },
  { code: "PW", name: "Palau" },
  { code: "PA", name: "Panama" },
  { code: "PG", name: "Papua New Guinea" },
  { code: "PY", name: "Paraguay" },
  { code: "PE", name: "Peru" },
  { code: "PH", name: "Philippines" },
  { code: "PL", name: "Poland" },
  { code: "PT", name: "Portugal" },
  { code: "QA", name: "Qatar" },
  { code: "RO", name: "Romania" },
  { code: "RU", name: "Russia" },
  { code: "RW", name: "Rwanda" },
  { code: "KN", name: "Saint Kitts and Nevis" },
  { code: "LC", name: "Saint Lucia" },
  { code: "VC", name: "Saint Vincent and the Grenadines" },
  { code: "WS", name: "Samoa" },
  { code: "SM", name: "San Marino" },
  { code: "ST", name: "Sao Tome and Principe" },
  { code: "SA", name: "Saudi Arabia" },
  { code: "SN", name: "Senegal" },
  { code: "RS", name: "Serbia" },
  { code: "SC", name: "Seychelles" },
  { code: "SL", name: "Sierra Leone" },
  { code: "SG", name: "Singapore" },
  { code: "SK", name: "Slovakia" },
  { code: "SI", name: "Slovenia" },
  { code: "SB", name: "Solomon Islands" },
  { code: "SO", name: "Somalia" },
  { code: "ZA", name: "South Africa" },
  { code: "KR", name: "South Korea" },
  { code: "SS", name: "South Sudan" },
  { code: "ES", name: "Spain" },
  { code: "LK", name: "Sri Lanka" },
  { code: "SD", name: "Sudan" },
  { code: "SR", name: "Suriname" },
  { code: "SE", name: "Sweden" },
  { code: "CH", name: "Switzerland" },
  { code: "SY", name: "Syria" },
  { code: "TW", name: "Taiwan" },
  { code: "TJ", name: "Tajikistan" },
  { code: "TZ", name: "Tanzania" },
  { code: "TH", name: "Thailand" },
  { code: "TL", name: "Timor-Leste" },
  { code: "TG", name: "Togo" },
  { code: "TO", name: "Tonga" },
  { code: "TT", name: "Trinidad and Tobago" },
  { code: "TN", name: "Tunisia" },
  { code: "TR", name: "Turkey" },
  { code: "TM", name: "Turkmenistan" },
  { code: "TV", name: "Tuvalu" },
  { code: "UG", name: "Uganda" },
  { code: "UA", name: "Ukraine" },
  { code: "AE", name: "United Arab Emirates" },
  { code: "GB", name: "United Kingdom" },
  { code: "US", name: "United States" },
  { code: "UY", name: "Uruguay" },
  { code: "UZ", name: "Uzbekistan" },
  { code: "VU", name: "Vanuatu" },
  { code: "VA", name: "Vatican City" },
  { code: "VE", name: "Venezuela" },
  { code: "VN", name: "Vietnam" },
  { code: "YE", name: "Yemen" },
  { code: "ZM", name: "Zambia" },
  { code: "ZW", name: "Zimbabwe" },
];

const US_STATES = [
  ["US-AL", "Alabama"],
  ["US-AK", "Alaska"],
  ["US-AZ", "Arizona"],
  ["US-AR", "Arkansas"],
  ["US-CA", "California"],
  ["US-CO", "Colorado"],
  ["US-CT", "Connecticut"],
  ["US-DE", "Delaware"],
  ["US-DC", "District of Columbia"],
  ["US-FL", "Florida"],
  ["US-GA", "Georgia"],
  ["US-HI", "Hawaii"],
  ["US-ID", "Idaho"],
  ["US-IL", "Illinois"],
  ["US-IN", "Indiana"],
  ["US-IA", "Iowa"],
  ["US-KS", "Kansas"],
  ["US-KY", "Kentucky"],
  ["US-LA", "Louisiana"],
  ["US-ME", "Maine"],
  ["US-MD", "Maryland"],
  ["US-MA", "Massachusetts"],
  ["US-MI", "Michigan"],
  ["US-MN", "Minnesota"],
  ["US-MS", "Mississippi"],
  ["US-MO", "Missouri"],
  ["US-MT", "Montana"],
  ["US-NE", "Nebraska"],
  ["US-NV", "Nevada"],
  ["US-NH", "New Hampshire"],
  ["US-NJ", "New Jersey"],
  ["US-NM", "New Mexico"],
  ["US-NY", "New York"],
  ["US-NC", "North Carolina"],
  ["US-ND", "North Dakota"],
  ["US-OH", "Ohio"],
  ["US-OK", "Oklahoma"],
  ["US-OR", "Oregon"],
  ["US-PA", "Pennsylvania"],
  ["US-RI", "Rhode Island"],
  ["US-SC", "South Carolina"],
  ["US-SD", "South Dakota"],
  ["US-TN", "Tennessee"],
  ["US-TX", "Texas"],
  ["US-UT", "Utah"],
  ["US-VT", "Vermont"],
  ["US-VA", "Virginia"],
  ["US-WA", "Washington"],
  ["US-WV", "West Virginia"],
  ["US-WI", "Wisconsin"],
  ["US-WY", "Wyoming"],
];

const CA_REGIONS = [
  ["CA-AB", "Alberta"],
  ["CA-BC", "British Columbia"],
  ["CA-MB", "Manitoba"],
  ["CA-NB", "New Brunswick"],
  ["CA-NL", "Newfoundland and Labrador"],
  ["CA-NT", "Northwest Territories"],
  ["CA-NS", "Nova Scotia"],
  ["CA-NU", "Nunavut"],
  ["CA-ON", "Ontario"],
  ["CA-PE", "Prince Edward Island"],
  ["CA-QC", "Quebec"],
  ["CA-SK", "Saskatchewan"],
  ["CA-YT", "Yukon"],
];

const AU_REGIONS = [
  ["AU-ACT", "Australian Capital Territory"],
  ["AU-NSW", "New South Wales"],
  ["AU-NT", "Northern Territory"],
  ["AU-QLD", "Queensland"],
  ["AU-SA", "South Australia"],
  ["AU-TAS", "Tasmania"],
  ["AU-VIC", "Victoria"],
  ["AU-WA", "Western Australia"],
];

const GB_REGIONS = [
  ["GB-ENG", "England"],
  ["GB-NIR", "Northern Ireland"],
  ["GB-SCT", "Scotland"],
  ["GB-WLS", "Wales"],
];

function toRegionOptions(pairs) {
  return pairs
    .map(([code, name]) => ({ code, name }))
    .sort((a, b) => a.name.localeCompare(b.name, "en"));
}

const SUBDIVISIONS_BY_COUNTRY = {
  US: toRegionOptions(US_STATES),
  CA: toRegionOptions(CA_REGIONS),
  AU: toRegionOptions(AU_REGIONS),
  GB: toRegionOptions(GB_REGIONS),
};

const COUNTRY_CODES = new Set(MATCH_COUNTRY_LIST.map((country) => country.code));

export const MATCH_COUNTRIES = Object.freeze(
  MATCH_COUNTRY_LIST.slice().sort((a, b) => a.name.localeCompare(b.name, "en")),
);

export function normalizeMatchCountry(value) {
  if (typeof value !== "string") {
    return "";
  }
  const code = value.trim().toUpperCase();
  return COUNTRY_CODES.has(code) ? code : "";
}

export function subdivisionsForCountry(countryCode) {
  const country = normalizeMatchCountry(countryCode);
  const list = SUBDIVISIONS_BY_COUNTRY[country];
  return list ? list.map((entry) => ({ ...entry })) : [];
}

export function normalizeMatchRegion(countryCode, value) {
  const country = normalizeMatchCountry(countryCode);
  if (!country || typeof value !== "string") {
    return "";
  }
  const code = value.trim().toUpperCase();
  const list = SUBDIVISIONS_BY_COUNTRY[country];
  if (!list?.some((entry) => entry.code === code)) {
    return "";
  }
  return code;
}

/** Changing country always clears the state, including when the country is cleared. */
export function locationSelectionForCountry(countryCode) {
  return {
    matchCountry: normalizeMatchCountry(countryCode),
    matchRegion: "",
  };
}

function queryNeedle(query) {
  return typeof query === "string" ? query.trim().toLowerCase() : "";
}

function pinOptionFirst(options, pinCode) {
  if (!pinCode) {
    return options.slice();
  }
  const pinned = [];
  const rest = [];
  for (const option of options) {
    if (option.code === pinCode) {
      pinned.push(option);
    } else {
      rest.push(option);
    }
  }
  return [...pinned, ...rest];
}

/**
 * Case-insensitive match on the display name, with the code as a fallback.
 * Name prefix matches stay ahead of other substring matches so "ut" offers Utah
 * before Connecticut. A pinned code stays first whenever it is in the result.
 */
export function filterLocationOptions(options, query, { pinCode = "" } = {}) {
  const source = Array.isArray(options) ? options : [];
  const needle = queryNeedle(query);
  if (!needle) {
    return pinOptionFirst(source, pinCode);
  }

  const prefixes = [];
  const substrings = [];
  const codes = [];
  for (const option of source) {
    const name = String(option.name).toLowerCase();
    const code = String(option.code).toLowerCase();
    const nameIndex = name.indexOf(needle);
    if (nameIndex === 0) {
      prefixes.push(option);
    } else if (nameIndex > 0) {
      substrings.push(option);
    } else if (code.includes(needle)) {
      codes.push(option);
    }
  }

  return pinOptionFirst([...prefixes, ...substrings, ...codes], pinCode);
}

/** Exact display name, otherwise exact code. Empty and unknown text do not match. */
export function resolveLocationOption(options, query) {
  if (!Array.isArray(options)) {
    return null;
  }
  const needle = queryNeedle(query);
  if (!needle) {
    return null;
  }
  const byName = options.find((option) => String(option.name).toLowerCase() === needle);
  if (byName) {
    return byName;
  }
  return options.find((option) => String(option.code).toLowerCase() === needle) ?? null;
}

/**
 * Options for the location combobox. An empty filter pins `pinCode` first, then
 * the clear row, then the remaining names. A typed filter keeps that pin when
 * the pinned entry still matches, and only includes the clear row when its
 * label matches the text.
 */
export function buildLocationList(options, query, { pinCode = "", clearLabel = "Not set" } = {}) {
  const filtered = filterLocationOptions(options, query, { pinCode });
  const needle = queryNeedle(query);
  const label = typeof clearLabel === "string" && clearLabel.trim() ? clearLabel : "Not set";
  const clearOption = { code: "", name: label };
  const includeClear = needle === "" || label.toLowerCase().includes(needle);
  if (!includeClear) {
    return filtered;
  }
  if (needle === "" && pinCode && filtered.some((option) => option.code === pinCode)) {
    const pinned = filtered.filter((option) => option.code === pinCode);
    const rest = filtered.filter((option) => option.code !== pinCode);
    return [...pinned, clearOption, ...rest];
  }
  return [clearOption, ...filtered];
}
