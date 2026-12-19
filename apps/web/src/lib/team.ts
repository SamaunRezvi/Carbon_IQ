import type { Country } from "@/components/site/flags";

export interface Person {
  readonly name: string;
  /** English phrase, translated where it is shown. */
  readonly role: string;
  readonly photo: string;
  readonly country: Country;
  /** The academic post, for the faculty. */
  readonly designation?: string;
  /** The department, shown above the university, when the person belongs to it. */
  readonly unit?: string;
  /** A single line in place of the department, for a member outside the university. */
  readonly note?: string;
}

export const INSTITUTION = "Daffodil International University";

export const DEPARTMENT = "Department of Computer Science and Engineering";

export const SUPERVISORS: readonly Person[] = [
  {
    name: "Dr. Fernaz Narin Nur",
    role: "Project Supervisor",
    designation: "Associate Dean and Professor",
    unit: DEPARTMENT,
    photo: "/team/fernaz-narin-nur-hd.webp",
    country: "BD",
  },
  {
    name: "Mr. Md. Hasanuzzaman Dipu",
    role: "Project Co-Supervisor",
    designation: "Assistant Professor",
    unit: DEPARTMENT,
    photo: "/team/hasanuzzaman-dipu-hd.webp",
    country: "BD",
  },
];

export const STUDENTS: readonly Person[] = [
  {
    name: "Alfi Shahrin Talukder",
    role: "Team Leader",
    photo: "/team/alfi-shahrin-talukder-hd.webp",
    country: "BD",
    unit: DEPARTMENT,
  },
  {
    name: "Samaun Rezvi",
    role: "Project Manager and Senior Developer",
    photo: "/team/samaun-rezvi-hd.webp",
    country: "BD",
    unit: DEPARTMENT,
  },
  {
    name: "Md. Samiul Islam",
    role: "Full-Stack Developer",
    photo: "/team/md-samiul-islam-hd.webp",
    country: "BD",
    unit: DEPARTMENT,
  },
  {
    name: "Samia Jahan",
    role: "Product/UX Designer",
    photo: "/team/samia-jahan-hd.webp",
    country: "BD",
    unit: DEPARTMENT,
  },
  {
    name: "Arnab Kumar Ghosh",
    role: "Pitch and Communications Manager",
    photo: "/team/arnab-kumar-ghosh-hd.webp",
    country: "BD",
    unit: DEPARTMENT,
  },
  {
    name: "Noyan Bakal",
    role: "Research and Data Analyst",
    photo: "/team/noyan-bakal-hd.webp",
    country: "DE",
    note: "Online team member",
  },
];
