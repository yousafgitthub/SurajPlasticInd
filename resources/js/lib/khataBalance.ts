import { formatPkr } from "@/lib/format";
import { t } from "@/lib/labels";

const MONEY_EPS = 0.01;

export function khataNet(receive: number, pay: number) {
  return Math.round((receive - pay) * 100) / 100;
}

export function khataNetLabel(receive: number, pay: number) {
  const net = khataNet(receive, pay);
  if (Math.abs(net) <= MONEY_EPS) {
    return t("settled");
  }
  if (net > 0) {
    return `${t("theyOweYou")} ${formatPkr(net)}`;
  }
  return `${t("youOwe")} ${formatPkr(Math.abs(net))}`;
}

export function khataNetClass(receive: number, pay: number) {
  const net = khataNet(receive, pay);
  if (Math.abs(net) <= MONEY_EPS) {
    return "khata-net-settled";
  }
  return net > 0 ? "khata-net-receive" : "khata-net-pay";
}
