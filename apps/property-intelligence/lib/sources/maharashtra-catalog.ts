export type ConnectorStatus =
  | "OFFICIAL_SERVICE_IDENTIFIED"
  | "MANUAL_WORKFLOW_DOCUMENTED"
  | "ACCESS_REVIEW_REQUIRED"
  | "NOT_CONNECTED";

export type SearchKey =
  | "PERSON_NAME"
  | "VILLAGE"
  | "DISTRICT"
  | "TALUKA"
  | "SURVEY_NUMBER"
  | "GAT_NUMBER"
  | "CTS_NUMBER"
  | "DOCUMENT_NUMBER"
  | "REGISTRATION_YEAR"
  | "SUB_REGISTRAR_OFFICE"
  | "ULPIN"
  | "APPLICATION_NUMBER";

export type MaharashtraSource = {
  id: string;
  name: string;
  department: string;
  officialUrl: string;
  evidenceUrl: string;
  recordTypes: string[];
  searchKeys: SearchKey[];
  accessMethod: string;
  status: ConnectorStatus;
  liveConnector: false;
  coverage: string;
  limitations: string[];
  permissionNote: string;
};

export const MAHARASHTRA_SOURCES: MaharashtraSource[] = [
  {
    id: "MH_COMMON_VILLAGE_MASTER",
    name: "Maharashtra Common Village Master (LGD web services)",
    department: "Settlement Commissioner and Director of Land Records, Maharashtra",
    officialUrl: "https://mahavillages.mahabhumi.gov.in/",
    evidenceUrl: "https://mahavillages.mahabhumi.gov.in/pdf/LGD%20WebServices.pdf",
    recordTypes: ["LGD district, taluka and village codes", "Marathi and English administrative names", "Department-specific ePCIS / eFerfar crosswalk services"],
    searchKeys: ["DISTRICT", "TALUKA", "VILLAGE"],
    accessMethod: "Published Common Village Master POST web services. The 2022 technical guide documents endpoints on a plain-HTTP IP address; snapshot retrieval is opt-in and requires manual integrity/access review.",
    status: "ACCESS_REVIEW_REQUIRED",
    liveConnector: false,
    coverage: "Published Maharashtra master; portal currently reports 36 districts, 358 talukas and 44,929 villages. Counts must be checked against each retrieved snapshot.",
    limitations: [
      "The published endpoint guide is dated 10 October 2022 and uses plain HTTP, so transport integrity is not assured.",
      "The service is an administrative geography directory, not a parcel geometry or ownership database.",
      "ePCIS, eFerfar and Census 2011 use separate legacy codes; these must be stored as crosswalks, not substituted for LGD codes.",
      "No production sync is enabled; fetched files require review before the approved geography importer is run."
    ],
    permissionNote: "Confirm current service availability and written access/reuse terms with the department. The snapshot script is disabled unless ALLOW_MH_MASTER_HTTP=true and never writes directly to the database."
  },
  {
    id: "MH_MAHABHUMI_GATEWAY",
    name: "Mahabhumi land-record services",
    department: "Revenue Department / Settlement Commissioner, Maharashtra",
    officialUrl: "https://mahabhumi.gov.in/Mahabhumilink/",
    evidenceUrl: "https://bhumiabhilekh.maharashtra.gov.in/Services",
    recordTypes: ["7/12", "8A", "Ferfar / mutation", "Property Card", "e-Records", "Cadastral maps"],
    searchKeys: ["VILLAGE", "DISTRICT", "TALUKA", "SURVEY_NUMBER", "GAT_NUMBER", "CTS_NUMBER"],
    accessMethod: "Separate citizen services, view-only services and premium digitally signed document workflows; official API service is listed but its specification and access terms must be obtained.",
    status: "ACCESS_REVIEW_REQUIRED",
    liveConnector: false,
    coverage: "Maharashtra; service and record coverage varies by record class and locality.",
    limitations: [
      "View-only Bhulekh content must not be represented as a digitally signed extract.",
      "The department warns against unauthorised duplication, misuse or sale of its data.",
      "A public API-service listing does not itself establish that this application is authorised to call it."
    ],
    permissionNote: "Do not automate portal access or bulk-copy data. Obtain current written access terms, API documentation or an approved customer-authorised workflow before enabling retrieval."
  },
  {
    id: "MH_IGR_ESEARCH",
    name: "IGR Maharashtra e-Search",
    department: "Department of Registration and Stamps, Maharashtra",
    officialUrl: "https://igrmaharashtra.gov.in/",
    evidenceUrl: "https://grievanceigr.maharashtra.gov.in/pdf/SARATHI_Eng.pdf",
    recordTypes: ["Index II", "Registered-document references", "Registration transaction details"],
    searchKeys: ["VILLAGE", "DISTRICT", "SURVEY_NUMBER", "GAT_NUMBER", "CTS_NUMBER", "DOCUMENT_NUMBER", "REGISTRATION_YEAR", "SUB_REGISTRAR_OFFICE"],
    accessMethod: "Official e-Search property-number and document-number workflows.",
    status: "OFFICIAL_SERVICE_IDENTIFIED",
    liveConnector: false,
    coverage: "Computerised registration records; official guidance says most Index II records from 2002 onward are available, not that all records are present.",
    limitations: [
      "Official e-Search guidance says its online e-Search does not search by a person's name.",
      "Property search requires locality and property number; document search requires document number, year and Sub-Registrar Office.",
      "Index II is an index/summary, not the complete registered instrument or a title determination."
    ],
    permissionNote: "Use only an officially documented and permitted workflow. Preserve government document IDs, receipts and retrieval provenance. No automated portal adapter is connected."
  },
  {
    id: "MH_IGR_INDEX_I_MANUAL",
    name: "IGR Sub-Registrar party-wise Index I search",
    department: "Department of Registration and Stamps, Maharashtra",
    officialUrl: "https://igrmaharashtra.gov.in/",
    evidenceUrl: "https://grievanceigr.maharashtra.gov.in/pdf/Citizen_Charter_English.pdf",
    recordTypes: ["Index I", "Party-wise registered-document search"],
    searchKeys: ["PERSON_NAME", "DISTRICT", "SUB_REGISTRAR_OFFICE"],
    accessMethod: "Documented Sub-Registrar Office application / inspection workflow; not the online e-Search name field.",
    status: "MANUAL_WORKFLOW_DOCUMENTED",
    liveConnector: false,
    coverage: "Subject to the relevant Sub-Registrar office, record period, prescribed application and current fee/rules.",
    limitations: [
      "This is distinct from the online e-Search facility, which the SARATHI guide says does not support person-name search.",
      "The Citizen Charter is older; current procedure, fees, forms and access eligibility must be reconfirmed with the department.",
      "A party appearing in Index I is not thereby established as the current owner."
    ],
    permissionNote: "Treat as an operator-assisted, case-by-case enquiry only after confirming the current process and customer authority. Do not represent it as an online live name-search connector."
  },
  {
    id: "MH_BHUNAKASHA",
    name: "Mahabhunakasha maps with land records",
    department: "Land Records Department, Maharashtra",
    officialUrl: "https://mahabhunakasha.mahabhumi.gov.in/27/index.html",
    evidenceUrl: "https://mumbaisuburban.gov.in/en/land-records/",
    recordTypes: ["Village cadastral maps", "Survey / CTS map references", "Map-linked land-record references"],
    searchKeys: ["VILLAGE", "DISTRICT", "SURVEY_NUMBER", "GAT_NUMBER", "CTS_NUMBER"],
    accessMethod: "Official map service; certified-copy and viewing workflows are distinct.",
    status: "ACCESS_REVIEW_REQUIRED",
    liveConnector: false,
    coverage: "Published for Maharashtra; map availability and digitisation quality vary by locality.",
    limitations: [
      "Map display or approximate overlay is not a boundary demarcation or legal survey.",
      "The district guidance describes links between map references and land-record identifiers; it does not establish a general public bulk-data API."
    ],
    permissionNote: "Use official map services and obtain permission/specifications for programmatic access or reuse. Do not infer parcel polygons from unverified screenshots."
  },
  {
    id: "MH_DIGITAL_SATBARA",
    name: "Digital Satbara digitally signed extracts",
    department: "Revenue Department / Settlement Commissioner, Maharashtra",
    officialUrl: "https://digitalsatbara.mahabhumi.gov.in/dslr",
    evidenceUrl: "https://bhumiabhilekh.maharashtra.gov.in/",
    recordTypes: ["Digitally signed 7/12", "8A", "Ferfar / mutation extract", "Property Card"],
    searchKeys: ["VILLAGE", "DISTRICT", "TALUKA", "SURVEY_NUMBER", "GAT_NUMBER", "CTS_NUMBER"],
    accessMethod: "Citizen login, OTP-based login or approved department integration; payment and document delivery are government-controlled.",
    status: "ACCESS_REVIEW_REQUIRED",
    liveConnector: false,
    coverage: "Maharashtra; availability depends on the record and portal coverage.",
    limitations: [
      "The official FAQ describes regular login and mobile OTP login; the platform must not collect or retain customer passwords or OTPs.",
      "View-only records and digitally signed downloads are different services.",
      "Government fees and portal terms must be rechecked at the time of each request."
    ],
    permissionNote: "Prefer an approved integration or customer-controlled authorisation flow. Do not automate login, bypass CAPTCHA or use shared citizen credentials."
  }
];

export function getMaharashtraSourceCatalog() {
  return {
    stateCode: "MH",
    stateName: "Maharashtra",
    generatedAt: "2026-12-08",
    liveConnectorCount: 0,
    sources: MAHARASHTRA_SOURCES
  };
}
