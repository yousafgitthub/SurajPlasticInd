import { PeopleKhataMysql } from "@/components/people/PeopleKhataMysql";

export default function Page(props: Parameters<typeof PeopleKhataMysql>[0]) {
  return <PeopleKhataMysql {...props} />;
}