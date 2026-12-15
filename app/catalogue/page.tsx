import type { Metadata } from "next";

export const metadata: Metadata = { title: "The Tekoto photo catalogue", description: "Explore the two Tekoto camper modules: the living space, double bed, kitchen, shower area and storage." };
const sections = [
  ["Living and dining", "uk-sample-living-wide.jpg", "A sofa for two and a folding table give you somewhere to sit down for breakfast or spread out a map."],
  ["The kitchen", "tekoto-kitchen.jpg", "A stainless-steel sink with an electric tap, a 40-litre portable fridge and space for supplies. The sink has a 30-litre fresh-water tank and a separate 40-litre grey-water tank."],
  ["The double bed", "tekoto-bed-layout.jpg", "Unfold the double bed and mattress for the night. A divider separates the sleeping area from the kitchen."],
  ["Washing on the road", "tekoto-shower.jpg", "The fold-away indoor shower area has its own water supply, separate from the kitchen tanks. A portable toilet is also included."],
  ["Built-in storage", "uk-sample-cabinet-open.jpg", "Cabinets and shelves keep everyday essentials close to hand."],
];
export default function Catalogue() {
  return <main className="tek-catalogue">
    <a className="brand" href="/" aria-label="Tekoto home"><strong>Tek</strong><span>oto</span></a>
    <p className="eyebrow">THE PHOTO CATALOGUE</p><h1>Inside the Tekoto camper.</h1>
    <p>Two expandable modules create one connected living space. Take a closer look at the layout and what comes as standard.</p>
    <div className="tek-catalogue-grid">{sections.map(([name,image,copy])=><section key={name}>
      <img src={"/images/"+image} alt={name+" in the Tekoto camper interior"} loading="lazy"/>
      <h2>{name}</h2><p>{copy}</p></section>)}</div>
    <p><small>Photos show example configurations. The van, optional child bunk and other upgrades are not included in the standard system.</small></p>
    <a className="button" href="/#compatibility">Check my van</a>
  </main>;
}
