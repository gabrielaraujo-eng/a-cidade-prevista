// Conversa com o Web Worker. Cancelar encerra o Worker; o próximo pedido cria outro.
const TIMEOUT = 20000;

function createWorker() {
  // A versão de arquivo único injeta o código do Worker nesta variável.
  if (globalThis.__WORKER_SOURCE__) {
    const url = URL.createObjectURL(new Blob([globalThis.__WORKER_SOURCE__], { type: 'text/javascript' }));
    return new Worker(url);
  }
  return new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
}

export function createEngine() {
  let worker = null;
  let pending = null;
  let nextId = 0;

  function cancel() {
    if (pending) { clearTimeout(pending.timer); pending = null; worker?.terminate(); worker = null; }
  }

  function fail(message) {
    const p = pending;
    if (!p) return;
    cancel();
    p.reject(new Error(message));
  }

  function request(payload) {
    cancel();
    return new Promise((resolve, reject) => {
      const id = ++nextId;
      pending = { id, resolve, reject, timer: setTimeout(() => fail('tempo esgotado'), TIMEOUT) };
      try {
        if (!worker) {
          worker = createWorker();
          worker.onmessage = ({ data }) => {
            if (!pending || data.id !== pending.id) return;
            if (data.error) return fail(data.error);
            const p = pending;
            clearTimeout(p.timer);
            pending = null;
            p.resolve(data.result);
          };
          worker.onerror = () => { fail('o analisador não pôde ser iniciado'); worker = null; };
        }
        worker.postMessage({ ...payload, id });
      } catch (error) {
        fail(error.message);
      }
    });
  }

  return { request, cancel };
}
