// Minimal fake SMTP server for tests (Node, no dependencies). It never relays anything: every accepted message is
// written to a file in SMTP_DIR as JSON { authUser, authPass, mailFrom, rcptTo, data }.
// Flags (files in TMP): smtp.reject-auth -> answer 535 to AUTH; smtp.hang -> accept the connection and never answer.
// Plain text only: contact.php accepts unencrypted SMTP for loopback hosts only.
import net from 'node:net';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SMTP_PORT, SMTP_DIR, SMTP_REJECT_AUTH, SMTP_HANG } from './paths.mjs';

let counter = 0;

export function startFakeSmtp() {
  mkdirSync(SMTP_DIR, { recursive: true });
  const server = net.createServer((socket) => {
    socket.setEncoding('utf8');
    if (existsSync(SMTP_HANG)) return; // accept and stay silent: the client must time out
    const state = { authUser: null, authPass: null, mailFrom: null, rcptTo: [], inData: false, data: '', authStep: null, buf: '' };
    const send = (line) => socket.write(`${line}\r\n`);
    send('220 fake-smtp.test ESMTP ready');
    const b64 = (s) => Buffer.from(s, 'base64').toString('utf8');

    const handleLine = (line) => {
      if (state.inData) {
        if (line === '.') {
          state.inData = false;
          writeFileSync(
            join(SMTP_DIR, `msg.${Date.now()}.${++counter}.json`),
            JSON.stringify({ authUser: state.authUser, authPass: state.authPass, mailFrom: state.mailFrom, rcptTo: state.rcptTo, data: state.data }),
          );
          state.data = '';
          return send('250 2.0.0 queued');
        }
        state.data += `${line.startsWith('..') ? line.slice(1) : line}\r\n`; // dot-unstuffing
        return;
      }
      if (state.authStep === 'user') {
        state.authUser = b64(line);
        state.authStep = 'pass';
        return send(`334 ${Buffer.from('Password:').toString('base64')}`);
      }
      if (state.authStep === 'pass') {
        state.authPass = b64(line);
        state.authStep = null;
        return existsSync(SMTP_REJECT_AUTH) ? send('535 5.7.8 authentication failed') : send('235 2.7.0 authenticated');
      }
      const cmd = line.toUpperCase();
      if (cmd.startsWith('EHLO') || cmd.startsWith('HELO')) {
        socket.write('250-fake-smtp.test\r\n250-8BITMIME\r\n250 AUTH LOGIN PLAIN\r\n');
      } else if (cmd.startsWith('AUTH PLAIN')) {
        const [, user, pass] = b64(line.slice(11).trim()).split('\0');
        state.authUser = user;
        state.authPass = pass;
        existsSync(SMTP_REJECT_AUTH) ? send('535 5.7.8 authentication failed') : send('235 2.7.0 authenticated');
      } else if (cmd.startsWith('AUTH LOGIN')) {
        state.authStep = 'user';
        send(`334 ${Buffer.from('Username:').toString('base64')}`);
      } else if (cmd.startsWith('MAIL FROM:')) {
        state.mailFrom = (line.match(/<([^>]*)>/) || [])[1] ?? line;
        send('250 2.1.0 ok');
      } else if (cmd.startsWith('RCPT TO:')) {
        state.rcptTo.push((line.match(/<([^>]*)>/) || [])[1] ?? line);
        send('250 2.1.5 ok');
      } else if (cmd === 'DATA') {
        state.inData = true;
        send('354 end data with <CR><LF>.<CR><LF>');
      } else if (cmd === 'QUIT') {
        send('221 2.0.0 bye');
        socket.end();
      } else if (cmd === 'RSET' || cmd === 'NOOP') {
        send('250 ok');
      } else {
        send('502 5.5.2 command not recognized');
      }
    };
    socket.on('data', (chunk) => {
      state.buf += chunk;
      let i;
      while ((i = state.buf.indexOf('\r\n')) >= 0) {
        const line = state.buf.slice(0, i);
        state.buf = state.buf.slice(i + 2);
        handleLine(line);
      }
    });
    socket.on('error', () => {});
  });
  return new Promise((resolve) => server.listen(SMTP_PORT, '127.0.0.1', () => resolve(server)));
}
