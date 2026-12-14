import {createHash, createHmac, timingSafeEqual} from 'node:crypto';

const checkoutHosts = new Set(['t.me', 'pay.send.tg', 'pay.crypt.bot']);

function euros(cents) {
  if (!Number.isSafeInteger(cents) || cents < 1) throw Error('Invalid invoice amount');
  return Math.floor(cents / 100) + '.' + String(cents % 100).padStart(2, '0');
}

export function cryptoPay({token, request = fetch}) {
  if (!token) throw Error('Crypto Pay application token required');
  const key = createHash('sha256').update(token).digest();

  async function call(method, params) {
    const response = await request('https://pay.crypt.bot/api/' + method, {
      method:'POST',
      headers:{'Crypto-Pay-API-Token':token, 'Content-Type':'application/json'},
      body:JSON.stringify(params),
      signal:AbortSignal.timeout(10000),
      redirect:'error'
    });
    if (!response.ok) throw Error('Crypto Pay HTTP ' + response.status);
    const result = await response.json();
    if (!result.ok) throw Error('Crypto Pay rejected the request');
    return result.result;
  }

  return {
    async createInvoice({reference,cents}) {
      if (!/^[a-zA-Z0-9-]{8,64}$/.test(reference)) throw Error('Invalid campaign reference');
      const invoice = await call('createInvoice',{
        currency_type:'fiat',fiat:'EUR',amount:euros(cents),payload:reference,
        description:'MurdiliMax advertising campaign',allow_comments:false,allow_anonymous:false,
        expires_in:1800
      });
      const link = new URL(invoice.bot_invoice_url);
      if (!Number.isSafeInteger(invoice.invoice_id) || invoice.invoice_id < 1 ||
          link.protocol !== 'https:' || !checkoutHosts.has(link.hostname) || link.username || link.password)
        throw Error('Unexpected Crypto Pay checkout');
      return {id:invoice.invoice_id,url:link.href};
    },
    async verifyPayment({id,reference,cents}) {
      if (!Number.isSafeInteger(id) || id < 1) throw Error('Invalid invoice ID');
      const result = await call('getInvoices',{invoice_ids:String(id)});
      const invoice = result.items.find(item => item.invoice_id === id);
      const amount=String(invoice?.amount);
      const [whole,fraction='']=amount.split('.');
      if (!invoice || invoice.payload !== reference || invoice.currency_type !== 'fiat' ||
          invoice.fiat !== 'EUR' || !/^\d+(?:\.\d{1,2})?$/.test(amount) ||
          whole+'.'+fraction.padEnd(2,'0')!==euros(cents)) throw Error('Invoice mismatch');
      return invoice.status === 'paid';
    },
    invoiceFromWebhook(rawBody,signature) {
      if (typeof signature !== 'string' || !/^[a-f0-9]{64}$/i.test(signature)) throw Error('Invalid webhook signature');
      const expected = createHmac('sha256',key).update(rawBody).digest();
      if (!timingSafeEqual(expected,Buffer.from(signature,'hex'))) throw Error('Invalid webhook signature');
      const update = JSON.parse(rawBody.toString('utf8'));
      if (update.update_type !== 'invoice_paid') return null;
      const id = update.payload?.invoice_id;
      if (!Number.isSafeInteger(id) || id < 1) throw Error('Invalid webhook invoice');
      return id;
    }
  };
}
