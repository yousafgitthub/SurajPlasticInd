import { PeopleKhataStatementMysql } from "@/components/people/PeopleKhataStatementMysql";

export default function Page(props: Parameters<typeof PeopleKhataStatementMysql>[0]) {
  return <PeopleKhataStatementMysql {...props} />;
}
