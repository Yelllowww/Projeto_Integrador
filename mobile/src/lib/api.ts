// Requisições HTTP do app (Apify e Dify, chamados direto do celular).
//
// Usa XMLHttpRequest (e não fetch) porque ele aceita um timeout explícito:
// no iOS o fetch desiste sozinho em ~60 s, e a análise do Apify pode levar até 3 min.

export class ErroApi extends Error {
  status: number;
  codigo?: string;
  constructor(mensagem: string, status: number, codigo?: string) {
    super(mensagem);
    this.name = 'ErroApi';
    this.status = status;
    this.codigo = codigo;
  }
}

export interface RespostaHttp {
  status: number;
  texto: string;
  json: any;
}

interface OpcoesHttp {
  headers?: Record<string, string>;
  body?: unknown;
  timeoutMs?: number;
}

export function http(metodo: 'GET' | 'POST', url: string, opcoes: OpcoesHttp = {}): Promise<RespostaHttp> {
  const { headers = {}, body, timeoutMs = 30000 } = opcoes;
  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest();
    xhr.open(metodo, url);
    xhr.timeout = timeoutMs;
    xhr.setRequestHeader('Accept', 'application/json');
    if (body !== undefined) xhr.setRequestHeader('Content-Type', 'application/json');
    Object.entries(headers).forEach(([k, v]) => xhr.setRequestHeader(k, v));

    xhr.onload = () => {
      let json: any = null;
      try {
        json = JSON.parse(xhr.responseText);
      } catch {
        /* resposta sem JSON */
      }
      resolve({ status: xhr.status, texto: xhr.responseText || '', json });
    };
    xhr.ontimeout = () => reject(new ErroApi('O serviço demorou demais para responder. Tente novamente.', 0, 'TIMEOUT'));
    xhr.onerror = () => reject(new ErroApi('Sem conexão com a internet. Confira sua rede e tente de novo.', 0, 'SEM_CONEXAO'));
    xhr.send(body !== undefined ? JSON.stringify(body) : null);
  });
}
