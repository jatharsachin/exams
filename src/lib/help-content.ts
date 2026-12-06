// src/lib/help-content.ts
/**
 * In-app help (X6): one short explanation per screen, in Marathi and English,
 * plus where the screen sits in the SPPU exam cycle.
 *
 * Labels only: the help text never changes PRN, subject codes or any statutory
 * wording shown on the screen.
 */

export interface HelpEntry {
  title: string;
  /** Which part of the exam cycle this screen belongs to. */
  stage: string;
  mr: string;
  en: string;
}

export const HELP_CONTENT: Record<string, HelpEntry> = {
  "masters-hub": {
    title: "Master Data Hub",
    stage: "Setup · every year",
    mr: "सर्व मास्टर माहितीचे एकच ठिकाण. संस्था, शैक्षणिक रचना, कर्मचारी, दर व नियम, निवड सूची, नमुने आणि आयात/निर्यात येथून भरा. पहिल्यांदा Institution, नंतर Lookups, Academic, People, Rules & Rates भरा. दर Verified करेपर्यंत बिल छापता येणार नाही.",
    en: "Single source of truth for all masters. Fill Institution first, then Lookups, Academic structure, People and Rules & Rates. Rates stay unverified (bills blocked) until the CEO verifies them against a SPPU circular.",
  },
  dashboard: {
    title: "Executive Dashboard",
    stage: "Overview · all stages",
    mr: "आजची परीक्षा, ब्लॉक, उपस्थिती, कर्मचारी कर्तव्ये आणि महत्त्वाच्या सूचना एका नजरेत. प्रत्येक कार्डावरून संबंधित स्क्रीन उघडते.",
    en: "Today's papers, blocks, attendance, staff duties and key alerts at a glance. Every card opens the matching screen.",
  },
  "sppu-data": {
    title: "SPPU Data & Records",
    stage: "1 Planning · 3 Exam Forms · 4 University Material",
    mr: "SPPU कडून आलेली नामलिस्ट, हॉल तिकीट यादी आणि विद्यार्थी नोंदी आयात करा. आयात करण्यापूर्वी बदलांची झलक दिसते; Merge निवडल्यास जुनी हजेरी व उत्तरपुस्तिका क्रमांक जपले जातात. PRN ही मुख्य ओळख आहे.",
    en: "Import SPPU namelists, hall-ticket lists and candidate records. Review the diff before applying; Merge preserves existing attendance and answer-book numbers. PRN is the primary key.",
  },
  "planning-timetable": {
    title: "Consolidated Timetable",
    stage: "1 Planning",
    mr: "परीक्षेचे वेळापत्रक तारीख, सत्र, विषय व QPD कोडसह भरा किंवा आयात करा. हेच पुढे जागा वाटप, कर्तव्यपत्रक आणि उपस्थितीचा आधार ठरते.",
    en: "Enter or import the paper calendar (date, session, subject, QPD code). It drives seating, duty rosters and attendance for the session.",
  },
  "planning-class-students": {
    title: "Class-Wise Students",
    stage: "1 Planning",
    mr: "वर्गानिहाय विद्यार्थ्यांची यादी, विषय नेमणूक आणि प्रमाण तपासा. एकच विद्यार्थी प्रत्येक पेपरसाठी वेगळ्या रांगेत असतो.",
    en: "Class rosters, subject assignment and counts. One student appears once per paper, keyed by PRN.",
  },
  "planning-seating": {
    title: "Seating Arrangement",
    stage: "1 Planning · 7 Exam Conduct",
    mr: "ब्लॉक व बाकांवर विद्यार्थ्यांची जागा वाटप करा. एका बाकावर एकाच पेपरचे दोन विद्यार्थी बसू नयेत अशी व्यवस्था, प्रति ब्लॉक ३० ची SPPU मर्यादा आणि उणीव असल्यास लाल सूचना दिसते.",
    en: "Allocate candidates to blocks and benches with anti-collusion interleaving, the SPPU 30-per-block cap and a red capacity-shortfall alert.",
  },
  "exam-orders": {
    title: "Duty Roster & Orders",
    stage: "7 Exam Conduct",
    mr: "कर्मचाऱ्यांची कर्तव्ये नेमा, सुट्टी व बदली नोंदवा आणि आदेश काढा. न्याय्य वाटप, स्वतःच्या विषयाला कर्तव्य नाही आणि रिलिव्हर याची काळजी प्रणाली घेते.",
    en: "Assign duties, record leave/exchanges and issue orders. The proposer balances the load and avoids a supervisor's own subject.",
  },
  "execution-duties": {
    title: "Duty Roster & Orders",
    stage: "7 Exam Conduct",
    mr: "दिवसनिहाय कर्तव्यपत्रक, ब्लॉकनिहाय नेमणुका आणि जारी केलेले आदेश. बदली किंवा रजेला कारण आणि पर्यायी व्यक्ती नोंदवा.",
    en: "Day-wise duty roster, block assignments and issued orders. Record a reason and a replacement for every exchange or leave.",
  },
  "conduction-liveblocks": {
    title: "Live Block Attendance",
    stage: "7 Exam Conduct",
    mr: "परीक्षेच्या दिवशी प्रत्येक ब्लॉकची हजेरी घ्या. डीफॉल्ट NOT_MARKED असतो; P/A/UFM नोंदवा, उत्तरपुस्तिका क्रमांक (AB) भरा आणि ब्लॉक रजिस्टर सेव्ह करा. Supervisor exam-day mode टॅबलेटवर मोठ्या बटणांसह उपलब्ध आहे.",
    en: "Take block attendance on exam day. Default is NOT_MARKED; record P/A/UFM, AB serials, then save the block register. Supervisor exam-day mode is tablet-friendly.",
  },
  "audit-deadstock": {
    title: "Strong Room & Deadstock",
    stage: "6 QP & Strong Room · 9 Post-Exam & Stationery",
    mr: "उत्तरपुस्तिका, पूरक पुस्तिका, स्टिकर आणि स्टेशनरीचा साठा, आवक, वाटप आणि शिल्लक तपासा. प्रत्यक्ष मोजणी व नोंद यांचा फरक (variance) दिसतो.",
    en: "Answer-book, supplement, sticker and stationery stock: receipts, issues, balance and physical-vs-recorded variance.",
  },
  "evaluation-internal": {
    title: "Internal Marks Ledger",
    stage: "2 Internal / CE · 11 Results",
    mr: "आंतरिक व प्रात्यक्षिक गुण भरा. गुण मर्यादेत ठेवले जातात, बेरीज स्वयंचलित आहे आणि SPPU पोर्टलसाठी लॉक केल्यावर बदल थांबतात. लॉक उघडल्याशिवाय गुण बदलू शकत नाहीत.",
    en: "Enter internal and practical marks with SPPU range clamping, auto-sum and a lock for portal upload. Locked papers cannot be edited until unlocked.",
  },
  "evaluation-results": {
    title: "SPPU Results",
    stage: "11 Results",
    mr: "SPPU निकालपत्र आयात करा, परीक्षार्थींशी जुळवा आणि उत्तीर्ण टक्केवारी पहा. गुणांमधून SGPA काढण्यासाठी पॅटर्नची ग्रेड टेबल वापरली जाते.",
    en: "Import SPPU result sheets, reconcile against registered candidates and review pass percentages. SGPA uses the pattern's grade table.",
  },
  "evaluation-remuneration": {
    title: "Remuneration & Billing",
    stage: "10 Bills & Orders",
    mr: "कर्तव्यांवरून मानधन मोजा, TA/DA जोडा आणि व्यक्तीनिहाय बिल छापा. दर परिपत्रकानुसार Verified नसल्यास बिल छापण्यापूर्वी प्रणाली थांबवते.",
    en: "Compute remuneration from duties, add TA/DA and print per-person bills. Printing is blocked until the effective rate card is verified.",
  },
  "reports-printables": {
    title: "Reports & Printables",
    stage: "Reports · all stages",
    mr: "सर्व नोंदी, रजिस्टर आणि फॉर्म एकाच ठिकाणी. फिल्टर लावा, पूर्वावलोकन पहा, छापा किंवा Excel मध्ये निर्यात करा.",
    en: "Every register, form and printable in one place: filter, preview, print or export to Excel.",
  },
  "reports-cycles": {
    title: "Exam Cycle Dashboard",
    stage: "All stages",
    mr: "सत्राचा १२ टप्प्यांचा प्रवास, प्रत्येक टप्प्याची चेकलिस्ट, मालक, देय तारीख आणि अडथळे. टप्पा पुढे नेण्यासाठी आवश्यक कामे व मास्टर्स पूर्ण असावीत; सत्र बंद केल्यावर सर्व read-only होते.",
    en: "The session's 12-stage journey with checklist, owners, due dates and blockers. Advancing needs the required items and complete masters; closing archives the session read-only.",
  },
  "services-grievance": {
    title: "Exam Grievance",
    stage: "12 Post-Result",
    mr: "विद्यार्थ्यांच्या तक्रारी नोंदवा, निराकरण लिहा आणि बंद करा. प्रत्येक कारवाई ऑडिटमध्ये जाते.",
    en: "Record student grievances, log the resolution and close them. Every action is audited.",
  },
  "services-revaluation": {
    title: "Photocopy & Revaluation",
    stage: "12 Post-Result",
    mr: "फोटोकॉपी व पुनर्मूल्यांकन अर्ज, मुदत, स्थिती आणि निकाल नोंदवा. मुदत संपलेल्या अर्जांची सूचना दिसते.",
    en: "Photocopy and revaluation applications with deadlines, status and outcome. Overdue applications are flagged.",
  },
  "services-unfairmeans": {
    title: "Unfair Means Cases",
    stage: "8 UFM",
    mr: "कॉपी प्रकरणे नोंदवा: PRN, पेपर, वेळ, जप्त साहित्य, प्रकार आणि विद्यापीठाकडे पाठवल्याची स्थिती. पंचनामा व विद्यार्थ्याच्या निवेदनाची छपाई सह्यांच्या जागांसह करा.",
    en: "Register UFM cases (PRN, paper, time, seized material, nature) and track forwarding to the university. Print the panchanama and candidate statement with signatures.",
  },
  "services-audit": {
    title: "Audit Trail",
    stage: "Cross-cutting",
    mr: "कोणी, कधी, कोणत्या नोंदीत काय बदल केला याचा इतिहास. बदलांपूर्वीची व नंतरची माहिती पाहता येते.",
    en: "Who changed what and when, with before/after values.",
  },
  "planning-noticeboard": {
    title: "Central Notice Board",
    stage: "7 Exam Conduct",
    mr: "परीक्षा केंद्राची सूचना फलक तयारी: दिवसाचे पेपर, ब्लॉक, खोल्या आणि सूचना. A4 फॉर्ममध्ये छापता येते.",
    en: "Centre notice board: papers of the day, blocks, rooms and instructions, printable in A4 formats.",
  },
  "conduction-reports": {
    title: "Conduction Reports",
    stage: "7 Exam Conduct",
    mr: "दिवसनिहाय व ब्लॉकनिहाय अहवाल: हजेरी, गैरहजर, UFM आणि उत्तरपुस्तिका यांचा एकत्रित ताळेबंद.",
    en: "Day-wise and block-wise reports: attendance, absentees, UFM and answer-book reconciliation together.",
  },
  "conduction-cap-bundles": {
    title: "CAP Bundle Slips",
    stage: "9 Post-Exam Dispatch",
    mr: "पेपरनिहाय उत्तरपुस्तिकांचे बंडल व त्यावरची पावती छापा: विषय, पेपर कोड, पुस्तिका संख्या आणि सह्या.",
    en: "Print answer-book bundle slips per paper with subject, code, bundle count and signature blocks.",
  },
};

/** Help for a screen; unknown keys get a generic cycle explanation. */
export function helpFor(key: string): HelpEntry {
  return (
    HELP_CONTENT[key] ?? {
      title: "Exam Management",
      stage: "SPPU exam cycle",
      mr: "ही स्क्रीन SPPU परीक्षा चक्राचा एक भाग आहे: साहित्य आयात → जागा वाटप → कर्तव्ये → हजेरी → गुण → निकाल → बिले → पुनर्मूल्यांकन. प्रश्न असल्यास CEO कडे विचारा.",
      en: "This screen is part of the SPPU exam cycle: material intake → seating → duties → attendance → marks → results → bills → post-result. Ask the CEO if unsure.",
    }
  );
}

/** Every documented key (used by the coverage test). */
export function documentedHelpKeys(): string[] {
  return Object.keys(HELP_CONTENT);
}
