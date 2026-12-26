// What tenants here pay for their home, and what that already covers (Settings, admin). One place, so no sheet, game, plan or AI
// answer assumes rent or a separate energy bill. Set by the server at start and by the page from each file it loads.
export const COVERS = ["electricity", "gas", "water"];
export const HOUSING = { label: "Service charge", includes: ["electricity"] };
export const cleanHousing = (x) => ({ label: String(x?.label ?? "").replace(/\s+/g, " ").trim().slice(0, 40) || "Service charge", includes: COVERS.filter((k) => (Array.isArray(x?.includes) ? x.includes : HOUSING.includes).includes(k)) });
export const setHousing = (x) => { if (x) Object.assign(HOUSING, cleanHousing(x)); };
const has = (k) => HOUSING.includes.includes(k), both = (list) => list.join(" and ");
// Energy a tenant may still pay on their own: "Gas and electric", "Gas", "Electric" or "". Gas alone is not assumed: not every home
// has it, so with electricity covered it is left out until someone adds it.
export const ownEnergy = () => (has("electricity") ? "" : has("gas") ? "Electric" : "Gas and electric");
export const homeBills = () => [HOUSING.label, ...(ownEnergy() ? [ownEnergy()] : [])];
export const homeLine = () => `HOUSING COST HERE: the tenant pays a ${HOUSING.label.toLowerCase()}${HOUSING.includes.length ? `. It includes ${both(HOUSING.includes)}: never suggest a separate bill, top-up or supplier for ${HOUSING.includes.length > 1 ? "these" : "this"}, unless the resident says they have one` : ""}. Do not assume rent, a benefit award or any other charge that is not on file.`;
