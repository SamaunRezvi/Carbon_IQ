import type { Country } from "@/components/site/flags";

export interface Person {
  readonly name: string;
  /** English phrase, translated where it is shown. */
  readonly role: string;
  readonly photo: string;
  readonly country: Country;
}

export const INSTITUTION = "Daffodil International University";

export const SUPERVISORS: readonly (Person & { readonly unit: string })[] = [
  {
    name: "Dr. Fernaz Narin Nur",
    role: "Associate Dean and Professor",
    unit: "Department of Computer Science and Engineering",
    photo: "/team/fernaz-narin-nur.webp",
    country: "BD",
  },
  {
    name: "Mr. Md. Hasanuzzaman Dipu",
    role: "Assistant Professor",
    unit: "Department of Computer Science and Engineering",
    photo: "/team/hasanuzzaman-dipu.webp",
    country: "BD",
  },
];

export const STUDENTS: readonly Person[] = [
  {
    name: "Samaun Rezvi",
    role: "Project manager and team lead",
    photo: "/team/samaun-rezvi.webp",
    country: "BD",
  },
  {
    name: "Alfi Shahrin Talukder",
    role: "Research and data",
    photo: "/team/alfi-shahrin-talukder.webp",
    country: "BD",
  },
  {
    name: "Arnab Kumar Ghosh",
    role: "Field survey and verification",
    photo: "/team/arnab-kumar-ghosh.webp",
    country: "BD",
  },
  {
    name: "Md. Samiul Islam",
    role: "Frontend and design",
    photo: "/team/md-samiul-islam.webp",
    country: "BD",
  },
  {
    name: "Noyan Bakal",
    role: "Modelling and analysis",
    photo: "/team/noyan-bakal.webp",
    country: "DE",
  },
  {
    name: "Samia Jahan",
    role: "Documentation and testing",
    photo: "/team/samia-jahan.webp",
    country: "BD",
  },
];
