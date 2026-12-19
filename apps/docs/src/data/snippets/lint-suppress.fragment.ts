// tupik-lint-disable-next-line tupik/no-weak-crypto -- «ETag, not a signature|ETag, não é assinatura»
const etag = createHash('md5').update(body).digest('hex');

run(script); // tupik-lint-disable-line tupik/no-dynamic-code

/* tupik-lint-disable tupik/no-insecure-cookie */ // «the whole file|o arquivo inteiro»
