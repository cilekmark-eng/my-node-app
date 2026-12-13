'use strict';

const crypto = require('node:crypto');

function derLength(length) {
  if (length < 0x80) {
    return Buffer.from([length]);
  }
  const bytes = [];
  let value = length;
  while (value > 0) {
    bytes.unshift(value & 0xff);
    value >>= 8;
  }
  return Buffer.from([0x80 | bytes.length, ...bytes]);
}

function tlv(tag, content) {
  return Buffer.concat([Buffer.from([tag]), derLength(content.length), content]);
}

function seq(...items) {
  return tlv(0x30, Buffer.concat(items));
}

function set(...items) {
  return tlv(0x31, Buffer.concat(items));
}

function utf8(value) {
  return tlv(0x0c, Buffer.from(value, 'utf8'));
}

function integer(value) {
  let bytes;
  if (Buffer.isBuffer(value)) {
    bytes = value;
  } else {
    let hex = value.toString(16);
    if (hex.length % 2 === 1) {
      hex = `0${hex}`;
    }
    bytes = Buffer.from(hex, 'hex');
  }
  if (bytes.length === 0) {
    return tlv(0x02, Buffer.from([0x00]));
  }
  if (bytes[0] & 0x80) {
    bytes = Buffer.concat([Buffer.from([0x00]), bytes]);
  }
  return tlv(0x02, bytes);
}

function oid(value) {
  const parts = value.split('.').map(Number);
  const bytes = [parts[0] * 40 + parts[1]];
  for (let i = 2; i < parts.length; i += 1) {
    const stack = [];
    let n = parts[i];
    do {
      stack.unshift(n & 0x7f);
      n >>= 7;
    } while (n > 0);
    for (let j = 0; j < stack.length - 1; j += 1) {
      stack[j] |= 0x80;
    }
    bytes.push(...stack);
  }
  return tlv(0x06, Buffer.from(bytes));
}

function utcTime(date) {
  const pad = (n) => String(n).padStart(2, '0');
  const text =
    pad(date.getUTCFullYear() % 100) +
    pad(date.getUTCMonth() + 1) +
    pad(date.getUTCDate()) +
    pad(date.getUTCHours()) +
    pad(date.getUTCMinutes()) +
    pad(date.getUTCSeconds()) + 'Z';
  return tlv(0x17, Buffer.from(text, 'ascii'));
}

function pem(label, buffer) {
  const base64 = buffer.toString('base64').match(/.{1,64}/g).join('\n');
  return `-----BEGIN ${label}-----\n${base64}\n-----END ${label}-----\n`;
}

const NULL_VALUE = Buffer.from([0x05, 0x00]);
const OID_RSA = '1.2.840.113549.1.1.1';
const OID_SHA256_RSA = '1.2.840.113549.1.1.11';
const OID_CN = '2.5.4.3';
const OID_SUBJECT_ALT_NAME = '2.5.29.17';
const OID_BASIC_CONSTRAINTS = '2.5.29.19';

function generalName(value) {
  if (/^\d{1,3}(\.\d{1,3}){3}$/.test(value)) {
    return tlv(0x87, Buffer.from(value.split('.').map(Number)));
  }
  return tlv(0x82, Buffer.from(value, 'ascii'));
}

function createSelfSignedCertificate(options) {
  const opts = options || {};
  const commonName = opts.commonName || 'localhost';
  const days = opts.days || 825;
  const altNames = opts.altNames || ['localhost', '127.0.0.1'];

  const { publicKey, privateKey } = crypto.generateKeyPairSync('rsa', {
    modulusLength: 2048,
    publicKeyEncoding: { type: 'pkcs1', format: 'der' },
    privateKeyEncoding: { type: 'pkcs8', format: 'pem' }
  });

  const serial = crypto.randomBytes(16);
  serial[0] &= 0x7f;
  const notBefore = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const notAfter = new Date(Date.now() + days * 24 * 60 * 60 * 1000);

  const signatureAlgorithm = seq(oid(OID_SHA256_RSA), NULL_VALUE);
  const subjectPublicKeyInfo = seq(
    seq(oid(OID_RSA), NULL_VALUE),
    tlv(0x03, Buffer.concat([Buffer.from([0x00]), publicKey]))
  );
  const name = seq(set(seq(oid(OID_CN), utf8(commonName))));

  const alternativeNames = seq(...altNames.map((value) => generalName(value)));
  const extensions = tlv(0xa3, seq(
    seq(oid(OID_SUBJECT_ALT_NAME), tlv(0x04, alternativeNames)),
    seq(oid(OID_BASIC_CONSTRAINTS), tlv(0x04, seq()))
  ));

  const tbsCertificate = seq(
    tlv(0xa0, integer(2)),
    integer(serial),
    signatureAlgorithm,
    name,
    seq(utcTime(notBefore), utcTime(notAfter)),
    name,
    subjectPublicKeyInfo,
    extensions
  );

  const signature = crypto.sign('sha256', tbsCertificate, privateKey);
  const certificate = seq(
    tbsCertificate,
    signatureAlgorithm,
    tlv(0x03, Buffer.concat([Buffer.from([0x00]), signature]))
  );

  return {
    key: privateKey,
    cert: pem('CERTIFICATE', certificate)
  };
}

module.exports = { createSelfSignedCertificate };
