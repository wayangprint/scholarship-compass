/**
 * Local scholarship dataset — public facts only, verified 22 Nov 2026
 * against official programme sites (see README.md "Dataset sources").
 *
 * Rules followed here:
 * - `window` is a TYPICAL annual application window (e.g. "Aug–Oct"),
 *   never a specific 2027 date. Exact dates change every cycle; the app
 *   tells users to verify on the official site before applying.
 * - `url` points at the official programme homepage. Where a deep link
 *   was not verified verbatim, the official root domain is used.
 * - Funding / level / coverage are the programme's published facts.
 * - If an entry becomes doubtful, delete it — 12 correct entries beat
 *   15 doubtful ones.
 */

export type DegreeLevel = "bachelor" | "master" | "phd";

export interface Scholarship {
  id: string;
  name: string;
  provider: string;
  country: string;
  levels: DegreeLevel[];
  funding: "Fully funded" | "Partial funding";
  coverage: string;
  /** Typical annual application window — NOT a verified 2027 deadline. */
  window: string;
  url: string;
  blurb: string;
  /** Published minimum GPA where the programme states one (4.00 scale). */
  minGpa?: string;
  /** Programme requires professional work experience. */
  workExperience?: boolean;
}

export const SCHOLARSHIPS: Scholarship[] = [
  {
    id: "lpdp",
    name: "LPDP Scholarship",
    provider: "Lembaga Pengelola Dana Pendidikan (LPDP), Ministry of Finance",
    country: "Indonesia & abroad",
    levels: ["master", "phd"],
    funding: "Fully funded",
    coverage:
      "Full tuition, monthly living allowance, travel, health insurance, research/thesis support; return-to-Indonesia commitment.",
    window: "Jan–Feb & Jun–Jul",
    url: "https://lpdp.kemenkeu.go.id",
    blurb:
      "Indonesia's flagship endowment-funded award for citizens pursuing a master's or PhD at home or abroad.",
    minGpa: "3.00",
  },
  {
    id: "chevening",
    name: "Chevening Scholarship",
    provider: "UK Foreign, Commonwealth & Development Office (FCDO)",
    country: "United Kingdom",
    levels: ["master"],
    funding: "Fully funded",
    coverage:
      "Full tuition for a one-year taught master's, monthly stipend, return flights, visa fees.",
    window: "Aug–Oct",
    url: "https://www.chevening.org/scholarships/",
    blurb:
      "The UK government's global leadership award; requires an undergraduate degree and ~2,800 hours of work experience.",
    minGpa: "2:1 honours equivalent",
    workExperience: true,
  },
  {
    id: "mext",
    name: "Japanese Government (MEXT) Scholarship",
    provider: "Ministry of Education, Culture, Sports, Science and Technology (MEXT), Japan",
    country: "Japan",
    levels: ["bachelor", "master", "phd"],
    funding: "Fully funded",
    coverage:
      "Tuition waived, monthly stipend (about ¥117,000–¥148,000 depending on level), return airfare.",
    window: "Apr–May",
    url: "https://www.mext.go.jp/en/",
    blurb:
      "Japan's government scholarship via embassy or university recommendation; includes research, undergraduate and teacher-training tracks.",
  },
  {
    id: "daad-epos",
    name: "DAAD EPOS — Development-Related Postgraduate Courses",
    provider: "German Academic Exchange Service (DAAD)",
    country: "Germany",
    levels: ["master", "phd"],
    funding: "Fully funded",
    coverage:
      "Monthly payments (€992 master's / €1,300–€1,400 PhD), travel allowance, health/accident/liability insurance.",
    window: "Varies by course",
    url: "https://www.daad.de/en/",
    blurb:
      "For graduates from developing countries with at least 2 years of professional experience; apply directly to the chosen course.",
    workExperience: true,
  },
  {
    id: "australia-awards",
    name: "Australia Awards Scholarship",
    provider: "Australian Department of Foreign Affairs and Trade (DFAT)",
    country: "Australia",
    levels: ["bachelor", "master", "phd"],
    funding: "Fully funded",
    coverage:
      "Full tuition, return airfare, establishment allowance, living allowance, Overseas Student Health Cover.",
    window: "Feb–Apr",
    url: "https://www.australiaawards.gov.au/",
    blurb:
      "Long-term awards for citizens of partner countries in the Indo-Pacific region and beyond; scholars return home for at least 2 years.",
  },
  {
    id: "fulbright",
    name: "Fulbright Foreign Student Program (Indonesia)",
    provider: "US Government, administered in Indonesia by AMINEF",
    country: "United States",
    levels: ["master", "phd"],
    funding: "Fully funded",
    coverage:
      "Tuition, living allowance, airfare, health insurance, J-1 visa sponsorship; university placement handled by AMINEF/IIE.",
    window: "Oct–Feb",
    url: "https://www.aminef.or.id/grants-for-indonesians/fulbright-programs/scholarship/",
    blurb:
      "The US flagship exchange award; Indonesian applicants need GPA 3.00+ and TOEFL ITP 550 (master's) / 575 (PhD).",
    minGpa: "3.00",
  },
  {
    id: "erasmus-mundus",
    name: "Erasmus Mundus Joint Masters",
    provider: "European Union (Erasmus+)",
    country: "Europe (multi-country)",
    levels: ["master"],
    funding: "Fully funded",
    coverage:
      "Participation costs covered plus €1,400/month living allowance for up to 24 months, travel and installation support.",
    window: "Oct–Jan",
    url: "https://erasmus-plus.ec.europa.eu/opportunities/individuals/students/erasmus-mundus-joint-masters",
    blurb:
      "A joint master's delivered by a consortium in at least two countries; apply directly to the chosen programme (up to 3).",
  },
  {
    id: "gks",
    name: "Global Korea Scholarship (GKS)",
    provider: "National Institute for International Education (NIIED), South Korea",
    country: "South Korea",
    levels: ["bachelor", "master", "phd"],
    funding: "Fully funded",
    coverage:
      "Tuition, round-trip airfare, monthly allowance, health insurance, plus 1 year of Korean language training.",
    window: "Feb (graduate) · Sep (undergraduate)",
    url: "https://www.studyinkorea.go.kr/ko/plan/scholarship.do",
    blurb:
      "Korea's flagship award via embassy or university track; undergraduate under 25, graduate under 40, GPA top 20% or 80%+.",
    minGpa: "80% / top 20%",
  },
  {
    id: "turkiye-burslari",
    name: "Türkiye Burslari (Türkiye Scholarships)",
    provider: "Presidency for Turks Abroad and Related Communities (YTB)",
    country: "Türkiye",
    levels: ["bachelor", "master", "phd"],
    funding: "Fully funded",
    coverage:
      "Full tuition, monthly stipend, free accommodation, health insurance, 1-year Turkish language course, return flight.",
    window: "Jan–Feb",
    url: "https://www.turkiyeburslari.gov.tr/",
    blurb:
      "One annual round for all levels; undergraduate under 21 (70%+), master's under 30, PhD under 35 (75%+).",
  },
  {
    id: "csc",
    name: "Chinese Government Scholarship (CSC)",
    provider: "China Scholarship Council (CSC), Ministry of Education",
    country: "China",
    levels: ["bachelor", "master", "phd"],
    funding: "Fully funded",
    coverage:
      "Tuition waiver, on-campus accommodation, medical insurance, monthly stipend (¥2,500 bachelor / ¥3,000 master / ¥3,500 PhD).",
    window: "Jan–Apr",
    url: "https://www.campuschina.org/",
    blurb:
      "Apply via embassy (Type A) or directly to a designated university (Type B); undergraduate applicants take the CSCA assessment.",
  },
  {
    id: "bdgs",
    name: "Brunei Darussalam Government Scholarship (BDGS)",
    provider: "Ministry of Foreign Affairs, Brunei Darussalam",
    country: "Brunei Darussalam",
    levels: ["bachelor", "master"],
    funding: "Fully funded",
    coverage:
      "Tuition, monthly allowance (BND 650), accommodation, return airfare, medical insurance at five Brunei institutions.",
    window: "Dec–Feb",
    url: "https://www.mfa.gov.bn/",
    blurb:
      "Fully funded study at Universiti Brunei Darussalam, UTB, UNISSA, Politeknik Brunei and KUPU SB for international students.",
  },
  {
    id: "manaaki",
    name: "Manaaki New Zealand Scholarship",
    provider: "New Zealand Ministry of Foreign Affairs and Trade",
    country: "New Zealand",
    levels: ["bachelor", "master", "phd"],
    funding: "Fully funded",
    coverage:
      "Full tuition, NZ$615/week living allowance, return airfare, establishment and insurance allowances, research/travel support.",
    window: "Mar–Apr",
    url: "https://www.nzscholarships.govt.nz/",
    blurb:
      "New Zealand's flagship award for students from eligible partner countries, including Indonesia; strong development focus.",
  },
  {
    id: "si-global-professionals",
    name: "SI Scholarship for Global Professionals",
    provider: "Swedish Institute (SI)",
    country: "Sweden",
    levels: ["master"],
    funding: "Fully funded",
    coverage:
      "Full tuition, SEK 12,000/month living allowance, travel grant, insurance; for 1–2 year master's programmes.",
    window: "Oct–Feb",
    url: "https://si.se/en/apply/scholarships/",
    blurb:
      "For future global leaders from 41 eligible countries (including Indonesia) with work and leadership experience; apply to programmes first, then SI.",
    workExperience: true,
  },
  {
    id: "eiffel",
    name: "France Excellence Eiffel Scholarship",
    provider: "French Ministry for Europe and Foreign Affairs (via Campus France)",
    country: "France",
    levels: ["master", "phd"],
    funding: "Fully funded",
    coverage:
      "Monthly allowance (€1,181 master's / €1,800 PhD), return travel, health insurance, cultural activities; tuition not included.",
    window: "Oct–Jan",
    url: "https://www.campusfrance.org/en/",
    blurb:
      "French institutions nominate candidates — students cannot apply directly. Priority fields include science, engineering, economics, law and political science.",
  },
];

export const SCHOLARSHIP_BY_ID: Record<string, Scholarship> = Object.fromEntries(
  SCHOLARSHIPS.map((s) => [s.id, s]),
);
