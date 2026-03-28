const BDT_RATE = 110;

export function formatBDT(usdPrice: number): string {
  const bdt = usdPrice * BDT_RATE;
  const parts = bdt.toFixed(2).split(".");
  let int = parts[0];
  const dec = parts[1];
  let result = "";
  let count = 0;
  for (let i = int.length - 1; i >= 0; i--) {
    if (count > 0 && count === 3) { result = "," + result; }
    else if (count > 3 && (count - 3) % 2 === 0) { result = "," + result; }
    result = int[i] + result;
    count++;
  }
  return `${result}.${dec} ৳`;
}

export function rawBDT(usdPrice: number): number {
  return parseFloat((usdPrice * BDT_RATE).toFixed(2));
}
