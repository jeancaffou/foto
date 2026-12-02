"use strict";

const route = "/2026/11/martin-strel-planinsko-polje.html";
const assetRoot = "/assets/blog/2026/11/martin-strel/";
const instagramUrl = "https://www.instagram.com/p/DgSjhTSDScY/";
const lead = 1992;
const portraits = new Set([1975, 1983, 1989, 1991]);
const tallPortraits = new Set([1975, 1983]);
const groups = [
  [1973, 1974, 1975, 1976, 1988],
  [1981, 1982, 1989, 1991],
  [1983, 2002, 2006, 1998, 2010],
  [2028, 2033]
];

function photoSource(number) {
  return `${assetRoot}20261128-_MG_${number}.jpg`;
}

function escapeAttribute(value) {
  return value.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
}

function content(lang, images) {
  const byNumber = new Map(images.map((image) => [image.number, image]));

  function figure(number, caption = "") {
    const image = byNumber.get(number);
    const isLead = number === lead;
    const portrait = portraits.has(number);
    const width = portrait ? 1400 : 2100;
    const height = portrait ? 2100 : 1400;
    const smallWidth = width / 2;
    const small = image.src.replace(/\.jpg$/, "-1050.jpg");
    const sizes = isLead
      ? "(max-width: 1200px) 100vw, 1160px"
      : "(max-width: 760px) 100vw, (max-width: 1200px) 50vw, 580px";
    const className = isLead ? "photo-story-figure" : image.className;

    return `<figure${className ? ` class="${className}"` : ""}>
      <img src="${image.src}" srcset="${small} ${smallWidth}w, ${image.src} ${width}w" sizes="${sizes}" data-url="${image.src}" width="${width}" height="${height}" alt="${escapeAttribute(image.alt)}" loading="${isLead ? "eager" : "lazy"}" decoding="async">
      ${caption ? `<figcaption>${caption}</figcaption>` : ""}
    </figure>`;
  }

  function gallery(index, label) {
    return `<div class="photo-story-gallery" role="group" aria-label="${label}">
      ${groups[index].map((number) => figure(number)).join("\n")}
    </div>`;
  }

  function video(filename, caption, linkLabel) {
    const source = `${assetRoot}${filename}.mp4`;
    const captionId = `${filename}-caption`;
    return `<figure>
      <video src="${source}" poster="${assetRoot}${filename}-poster.jpg" width="720" height="1280" controls playsinline preload="none" aria-labelledby="${captionId}">
        <a href="${source}">${linkLabel}</a>
      </video>
      <figcaption id="${captionId}">${caption}</figcaption>
    </figure>`;
  }

  const instagramLabel = lang === "sl" ? "Poglej objavo na Instagramu" : "View the post on Instagram";
  const instagram = `<blockquote class="instagram-media" data-instgrm-permalink="${instagramUrl}" data-instgrm-version="14">
      <p><a href="${instagramUrl}">${instagramLabel}</a></p>
    </blockquote>
    <script async src="https://www.instagram.com/embed.js"></script>`;

  if (lang === "sl") {
    return `<p>V soboto, 28. novembra, je Martin Strel pri Planini stopil v vodo in odplaval proti Lazam. Na Planinskem polju je med zasneženimi bregovi nastalo jezero. Ob Strelu je bil reševalni čoln, v bližini pa je veslalo še nekaj ljudi.</p>

    ${figure(lead, "Martin Strel med čolni na poplavljenem Planinskem polju.")}

    ${gallery(0, "Od zasnežene ceste pri Planini do gladine")}

    <blockquote><p>»Če ne bi videl na lastne oči, ne bi verjel, da @martinstrel_official preplava Planinsko polje, kajti, eno je Amazonka, ki te itak odplakne, drugo, dragi moji, je pa Planinsko polje!«</p></blockquote>

    <p>Na Amazonki je Strelu pri napredovanju pomagal tok. Na poplavljenem polju ga ni neslo proti cilju, voda pa je imela le nekaj stopinj nad ničlo. Plaval je v neoprenski obleki, reševalni čoln pa je ves čas ostal v bližini.</p>

    ${gallery(1, "Martin Strel in spremljevalni čolni na začetku prečkanja")}

    <p>Fotografiral sem z veslaške deske, tik nad gladino. Ko je med oblaki posijalo sonce, so se valovi pred objektivom zableščali. Med odsevi se je videla sled, ki je po vsakem zamahu ostala za Strelom. Nad rdečim čolnom je plapolala slovenska zastava.</p>

    <div class="photo-story-videos" role="group" aria-label="Posnetka Domna Udoviča">
      ${video("martinstrel", "Domen Udovič je oba videa posnel iz reševalnega čolna. Na prvem fotografiram s supa.", "Odpri prvi posnetek")}
      ${video("martinstrel_1", "Na drugem posnetku mi uspe Martina s supom celo povoziti.", "Odpri drugi posnetek")}
    </div>

    ${gallery(2, "Plavanje, reševalni čoln in veslači na Planinskem polju")}

    ${gallery(3, "Martin Strel ob reševalnem čolnu")}

    <p>Ko je Strel pri Lazah prišel iz vode, so ga na bregu pričakali gledalci. Po plavanju so si z ekipo privoščili krvavice z zeljem.</p>

    ${instagram}`;
  }

  return `<p>On Saturday, 28 November, Martin Strel entered the water at Planina and set off for Laze. Floodwater had turned Planinsko polje into a lake between snow-covered banks. A rescue boat accompanied him, with several paddlers nearby.</p>

    ${figure(lead, "Martin Strel swimming between boats on the flooded Planinsko polje.")}

    ${gallery(0, "From the snowy roadside at Planina to the water")}

    <blockquote><p>“If I hadn’t seen it with my own eyes, I wouldn’t have believed @martinstrel_official would swim across Planinsko polje. The Amazon just sweeps you along. Planinsko polje, my friends, is another matter!”</p></blockquote>

    <p>The Amazon’s current had helped carry Strel downstream. On the flooded polje, he had no current to carry him towards Laze, and the water was only a few degrees above freezing. He wore a wetsuit, with the rescue boat close by throughout the crossing.</p>

    ${gallery(1, "Martin Strel and the support boats early in the crossing")}

    <p>I photographed from a paddleboard, just above the surface. When the sun came through the clouds, the waves caught the light right in front of the lens. Each stroke left a wake you could pick out in the glare. A Slovenian flag flew above the red boat.</p>

    <div class="photo-story-videos" role="group" aria-label="Clips filmed by Domen Udovič">
      ${video("martinstrel", "Domen Udovič filmed both clips from the rescue boat. In the first, I’m photographing from my paddleboard.", "Open the first video")}
      ${video("martinstrel_1", "In the second clip, I manage to run Martin over with my paddleboard.", "Open the second video")}
    </div>

    ${gallery(2, "The swim, the rescue boat and the paddlers on Planinsko polje")}

    ${gallery(3, "Martin Strel alongside the rescue boat")}

    <p>People were waiting on the bank as Strel came out of the water at Laze. After the swim, he and the crew sat down to blood sausage and cabbage.</p>

    ${instagram}`;
}

const tags = [
  { name: "Martin Strel", slug: "martin-strel" },
  { name: "Planinsko polje", slug: "planinsko-polje" }
];

module.exports = {
  id: "martin-strel-planinsko-polje",
  route,
  date: "2026-11-28T15:26:35+01:00",
  leadImage: photoSource(lead),
  featuredImage: photoSource(2028),
  images: [lead, ...groups.flat()].map((number) => ({
    number,
    src: photoSource(number),
    className: tallPortraits.has(number) ? "photo-story-gallery__portrait" : ""
  })),
  versions: {
    en: {
      title: "Martin Strel Swims Across Planinsko Polje",
      summary: "A cold-water crossing from Planina to Laze, photographed from a paddleboard on the flooded Planinsko polje.",
      metaItems: ["Planinsko polje, Slovenia"],
      categories: [
        { name: "Sport", slug: "sport" },
        { name: "Water", slug: "voda" }
      ],
      tags
    },
    sl: {
      title: "Martin Strel preplava Planinsko polje",
      summary: "V mrzli vodi od Planine do Laz, fotografirano z veslaške deske na poplavljenem Planinskem polju.",
      metaItems: ["Planinsko polje, Slovenija"],
      categories: [
        { name: "Šport", slug: "sport" },
        { name: "Voda", slug: "voda" }
      ],
      tags
    }
  },
  content
};
