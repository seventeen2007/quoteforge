/* QuoteForge v1 – calculations use integer minor units, never binary floats. */
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.QuoteForge = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';
  const CURRENCIES = Object.freeze({ IDR: 0, USD: 2, EUR: 2, GBP: 2, SGD: 2, MYR: 2 });
  const MAX_MINOR = 1000000000000000n;
  const MAX_ITEMS = 100;
  function fail(field, reason) { throw new Error(field + ': ' + reason); }
  function isObject(x) { return !!x && typeof x === 'object' && !Array.isArray(x); }
  function str(x, field, max, optional = false) {
    if (typeof x !== 'string') fail(field, 'must be text');
    const clean = x.trim();
    if (!optional && !clean) fail(field, 'required');
    if (clean.length > max) fail(field, 'maximum ' + max + ' characters');
    if (/\u0000/.test(clean)) fail(field, 'invalid character');
    return clean;
  }
  function decimal(value, scale, field, max, min = 0n) {
    if (typeof value !== 'string' || !/^\d+(?:\.\d+)?$/.test(value) || value.length > 30)
      fail(field, 'use non-negative decimal notation');
    const [whole, frac = ''] = value.split('.');
    if (frac.length > scale) fail(field, 'maximum ' + scale + ' decimal places');
    const n = BigInt(whole) * 10n ** BigInt(scale) + BigInt((frac + '0'.repeat(scale)).slice(0, scale) || '0');
    if (n < min || n > max) fail(field, 'outside supported range');
    return n;
  }
  function roundDiv(n, d) { return (n * 2n + d) / (2n * d); }
  function date(value, field, optional = false) {
    if (optional && value === '') return value;
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) fail(field, 'use YYYY-MM-DD');
    const d = new Date(value + 'T00:00:00Z');
    if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== value || value.slice(0,4) === '0000')
      fail(field, 'invalid calendar date');
    return value;
  }
  function validate(input) {
    if (!isObject(input) || input.version !== 1) fail('Document', 'unsupported schema version');
    const currency = input.currency;
    if (typeof currency !== 'string' || !Object.hasOwn(CURRENCIES, currency)) fail('Currency', 'unsupported currency');
    const scale = CURRENCIES[currency];
    const quote = {
      version: 1,
      number: str(input.number, 'Quote number', 48),
      issueDate: date(input.issueDate, 'Issue date'),
      validUntil: date(input.validUntil, 'Valid until', true),
      currency,
      seller: str(input.seller, 'Seller', 100),
      sellerDetails: str(input.sellerDetails, 'Seller details', 400, true),
      buyer: str(input.buyer, 'Buyer', 100),
      buyerDetails: str(input.buyerDetails, 'Buyer details', 400, true),
      discount: str(input.discount, 'Discount', 24),
      tax: str(input.tax, 'Tax', 24),
      notes: str(input.notes, 'Notes', 1000, true),
      items: []
    };
    if (quote.validUntil && quote.validUntil < quote.issueDate) fail('Valid until', 'cannot precede issue date');
    decimal(quote.discount, 2, 'Discount (%)', 10000n);
    decimal(quote.tax, 2, 'Tax (%)', 10000n);
    if (!Array.isArray(input.items) || input.items.length < 1 || input.items.length > MAX_ITEMS)
      fail('Items', 'provide 1–' + MAX_ITEMS + ' lines');
    quote.items = input.items.map((item, i) => {
      const prefix = 'Line ' + (i + 1);
      if (!isObject(item)) fail(prefix, 'invalid item');
      const line = {
        description: str(item.description, prefix + ' description', 180),
        quantity: str(item.quantity, prefix + ' quantity', 24),
        unitPrice: str(item.unitPrice, prefix + ' unit price', 24)
      };
      decimal(line.quantity, 3, prefix + ' quantity', 1000000000n, 1n);
      decimal(line.unitPrice, scale, prefix + ' unit price', MAX_MINOR);
      return line;
    });
    return quote;
  }
  function calculate(input) {
    const quote = validate(input);
    const scale = CURRENCIES[quote.currency];
    const lines = quote.items.map((line, i) => {
      const qty = decimal(line.quantity, 3, 'Quantity', 1000000000n, 1n);
      const price = decimal(line.unitPrice, scale, 'Unit price', MAX_MINOR);
      const amount = roundDiv(qty * price, 1000n);
      if (amount > MAX_MINOR) fail('Line ' + (i + 1), 'amount too large');
      return { ...line, price, amount };
    });
    const subtotal = lines.reduce((sum, line) => sum + line.amount, 0n);
    if (subtotal > MAX_MINOR) fail('Subtotal', 'amount too large');
    const discountRate = decimal(quote.discount, 2, 'Discount', 10000n);
    const taxRate = decimal(quote.tax, 2, 'Tax', 10000n);
    const discount = roundDiv(subtotal * discountRate, 10000n);
    const net = subtotal - discount;
    const tax = roundDiv(net * taxRate, 10000n);
    const total = net + tax;
    if (total > MAX_MINOR) fail('Total', 'amount too large');
    return { quote, lines, subtotal, discount, net, tax, total };
  }
  function format(amount, currency) {
    if (typeof amount !== 'bigint' || amount < 0n || !Object.hasOwn(CURRENCIES, currency)) fail('Money', 'invalid amount or currency');
    const scale = CURRENCIES[currency];
    const digits = amount.toString().padStart(scale + 1, '0');
    const whole = (scale ? digits.slice(0, -scale) : digits).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    return currency + ' ' + whole + (scale ? '.' + digits.slice(-scale) : '');
  }
  function parseJSON(content) {
    if (typeof content !== 'string' || content.length > 250000) fail('Import', 'maximum 250 KB document');
    let input;
    try { input = JSON.parse(content); } catch (_) { fail('Import', 'invalid JSON'); }
    return calculate(input).quote;
  }
  function sample() {
    return { version: 1, number:'QF-2027-001', issueDate:'2027-01-01', validUntil:'2027-01-15',
      currency:'IDR', seller:'Ruang Reka Studio (demo)', sellerDetails:'Surabaya • hello@example.invalid',
      buyer:'Kedai Arunika (demo)', buyerDetails:'Gresik, Jawa Timur', discount:'5', tax:'0',
      notes:'Contoh penawaran fiktif. Harga berlaku sampai tanggal yang tertera. Pekerjaan dimulai setelah ruang lingkup disetujui.',
      items:[{description:'Desain katalog produk',quantity:'1',unitPrice:'350000'},
      {description:'Penyusunan label harga',quantity:'16',unitPrice:'12500'},
      {description:'Penyuntingan data produk',quantity:'2.5',unitPrice:'40000'}] };
  }
  function blank() {
    const today = new Date(), local = [today.getFullYear(), String(today.getMonth()+1).padStart(2,'0'), String(today.getDate()).padStart(2,'0')].join('-');
    return { version:1, number:'', issueDate:local, validUntil:'', currency:'IDR', seller:'', sellerDetails:'',
      buyer:'', buyerDetails:'', discount:'0', tax:'0', notes:'', items:[{description:'', quantity:'1', unitPrice:'0'}] };
  }
  return { CURRENCIES, MAX_ITEMS, calculate, validate, format, parseJSON, sample, blank };
});
