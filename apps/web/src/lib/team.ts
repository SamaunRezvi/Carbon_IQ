import type { Country } from "@/components/site/flags";

export interface Person {
  readonly name: string;
  /** English phrase, translated where it is shown. */
  readonly role: string;
  readonly photo: string;
  readonly country: Country;
  /** The department, shown above the university, when the person belongs to it. */
  readonly unit?: string;
}

export const INSTITUTION = "Daffodil International University";

export const DEPARTMENT = "Department of Computer Science and Engineering";

export const SUPERVISORS: readonly Person[] = [
  {
    name: "Dr. Fernaz Narin Nur",
    role: "Associate Dean and Professor",
    unit: DEPARTMENT,
    photo: "/team/fernaz-narin-nur-white.webp",
    country: "BD",
  },
  {
    name: "Mr. Md. Hasanuzzaman Dipu",
    role: "Assistant Professor",
    unit: DEPARTMENT,
    photo: "/team/hasanuzzaman-dipu-white.webp",
    country: "BD",
  },
];

export const STUDENTS: readonly Person[] = [
  {
    name: "Alfi Shahrin Talukder",
    role: "Research and data",
    photo: "/team/alfi-shahrin-talukder-white.webp",
    country: "BD",
    unit: DEPARTMENT,
  },
  {
    name: "Samaun Rezvi",
    role: "Project manager and team lead",
    photo: "/team/samaun-rezvi-white.webp",
    country: "BD",
    unit: DEPARTMENT,
  },
  {
    name: "Md. Samiul Islam",
    role: "Frontend and design",
    photo: "/team/md-samiul-islam-white.webp",
    country: "BD",
    unit: DEPARTMENT,
  },
  {
    name: "Samia Jahan",
    role: "Documentation and testing",
    photo: "/team/samia-jahan-white.webp",
    country: "BD",
    unit: DEPARTMENT,
  },
  {
    name: "Arnab Kumar Ghosh",
    role: "Field survey and verification",
    photo: "/team/arnab-kumar-ghosh-white.webp",
    country: "BD",
    unit: DEPARTMENT,
  },
  {
    name: "Noyan Bakal",
    role: "Modelling and analysis",
    photo: "/team/noyan-bakal-white.webp",
    country: "DE",
  },
];
