# Tolkien

**Versão 2026.1.0**

Gateway de WhatsApp auto-hospedado. O Tolkien conecta uma ou mais contas de WhatsApp como "aparelho conectado" (igual
ao WhatsApp Web), guarda tudo o que elas sincronizam e deixa operar essas contas por um painel web, por uma API REST
ou por eventos em tempo real.

## O que ele faz

- **Conexões:** várias contas ao mesmo tempo, pareadas por QR code ou por código de 8 dígitos, com reconexão
  automática e restauração quando o servidor reinicia.
- **Mensagens:**
  - envio de 21 tipos: texto, mídias, enquete, botões, lista, carrossel, reação, edição, exclusão, encaminhamento e
    outros;
  - recebimento e gravação de tudo, com busca textual em português.
- **Histórico e mídias:** importação do histórico antigo ao parear e download automático das mídias em disco.
- **Chats, contatos e grupos:** grupos, comunidades, canais, etiquetas e bloqueados.
- **Ligações de voz e vídeo pela interface:**
  - fazer, atender e recusar, com o microfone e a câmera do navegador;
  - gravação opcional em disco e análise da gravação por IA.
- **IA:** resposta automática por conversa (Claude, OpenAI, API compatível ou modelo local).
- **Integração:**
  - API REST protegida por chave (`/api/v1`), documentada em `/api-docs`;
  - eventos publicados no Redis Pub/Sub para outros sistemas.
- **Log geral:** eventos, requisições, logins e erros gravados no MongoDB, com tela de consulta por categoria e
  filtros.

A documentação completa de cada parte está em [docs/](docs/README.md).

## Requisitos

| Componente | Versão          | Para quê                       |
| ---------- | --------------- | ------------------------------ |
| Node.js    | 24 ou mais nova | Servidor                       |
| PostgreSQL | 14 ou mais nova | Banco principal                |
| Redis      | 6 ou mais nova  | Filas, cache, travas e Pub/Sub |
| MongoDB    | 6 ou mais nova  | Log geral (opcional)           |

Com Docker, só é preciso o Docker com Compose: o `docker-compose.yaml` sobe todos esses serviços.

## Instalação com Docker (produção)

1. Crie o `.env` a partir do exemplo e preencha pelo menos `APP_ACCESS_KEY`, a senha da tela de login:

   ```sh
   cp .env.example .env
   ```

2. Suba tudo:

   ```sh
   docker compose up -d --build
   ```

3. Acesse `http://localhost:3333` e entre com a `APP_ACCESS_KEY`.

Na primeira subida, o contêiner gera o `APP_KEY` e as duas chaves de criptografia do WhatsApp (sessões e mensagens), se
estiverem vazios, e roda as migrations sozinho.

Cuidados:

- **Guarde as chaves de criptografia** (`WHATSAPP_ENCRYPTION_KEY` e `WHATSAPP_MESSAGE_ENCRYPTION_KEY`, ou os arquivos no
  volume de secrets). Sem a primeira, todas as conexões pareadas se perdem e será preciso parear de novo; sem a segunda,
  o conteúdo das mensagens salvas fica ilegível.
- **Portas ocupadas:** se alguma das portas padrão (3333, 5432, 6379, 27017) já estiver em uso na máquina, troque no
  `.env` com `APP_PORT`, `DOCKER_DB_PORT`, `DOCKER_REDIS_PORT` e `DOCKER_MONGO_PORT`.
- **Proxy reverso:** precisa repassar WebSocket (cabeçalhos `Upgrade`/`Connection`) para as ligações funcionarem.
- **Rede:** a máquina precisa de UDP de saída para o relay de mídia do WhatsApp.

## Instalação para desenvolvimento

1. Instale as dependências:

   ```sh
   npm install
   ```

2. Suba só os serviços de apoio pelo Docker (ou use instalações próprias):

   ```sh
   docker compose up -d postgres redis mongo
   ```

3. Crie e prepare o `.env`:

   ```sh
   cp .env.example .env
   node ace generate:key            # APP_KEY
   node ace generate:whatsapp-key   # WHATSAPP_ENCRYPTION_KEY e WHATSAPP_MESSAGE_ENCRYPTION_KEY
   ```

   Depois, edite o `.env`: defina `APP_ACCESS_KEY` e confira os dados do banco (`DB_*`), do Redis (`REDIS_*`) e do
   MongoDB (`MONGODB_URL`).

4. Crie as tabelas e suba o servidor:

   ```sh
   node ace migration:run
   npm run dev
   ```

5. Acesse `http://localhost:3333`.

## Configuração

Todas as opções ficam no `.env`. As principais:

| Variável                                                      | Obrigatória | Para quê                                                                                            |
| ------------------------------------------------------------- | :---------: | --------------------------------------------------------------------------------------------------- |
| `APP_KEY`                                                     |     sim     | Chave interna do servidor (cookies e sessão). Gere com `node ace generate:key`                      |
| `APP_ACCESS_KEY`                                              |     sim     | Senha da tela de login                                                                              |
| `WHATSAPP_ENCRYPTION_KEY`                                     |     sim     | Chave AES-256 que protege as credenciais das conexões. Gere com `node ace generate:whatsapp-key`    |
| `WHATSAPP_MESSAGE_ENCRYPTION_KEY`                             |     sim     | Chave AES-256 do conteúdo das mensagens e da busca (diferente da anterior). Gerada no mesmo comando |
| `DB_HOST`, `DB_PORT`, `DB_USER`, `DB_PASSWORD`, `DB_DATABASE` |     sim     | PostgreSQL                                                                                          |
| `REDIS_HOST`, `REDIS_PORT`, `REDIS_PASSWORD`                  |     sim     | Redis                                                                                               |
| `API_KEY`                                                     |     não     | Chave da API REST. Sem ela, a API fica desligada                                                    |
| `APP_URL`                                                     |     não     | Endereço público, usado nos exemplos da documentação da API                                         |
| `MONGODB_URL`, `MONGODB_DATABASE`                             |     não     | Log geral. Sem `MONGODB_URL`, o log fica desligado                                                  |
| `LOGS_RETENTION_DAYS`                                         |     não     | Dias que cada registro do log fica guardado (padrão 30)                                             |
| `WHATSAPP_MEDIA_PATH`                                         |     não     | Pasta das mídias e gravações (padrão `storage/whatsapp`)                                            |
| `WHATSAPP_MEDIA_MAX_MB`                                       |     não     | Tamanho máximo por arquivo baixado (padrão 100)                                                     |
| `WHATSAPP_CALLS_ENABLED`                                      |     não     | Ligações pela interface (padrão `true`)                                                             |
| `WHATSAPP_PUBSUB_ENABLED`                                     |     não     | Publicar eventos no Redis Pub/Sub (padrão `true`)                                                   |
| `WHATSAPP_DEVICE_NAME`                                        |     não     | Nome que aparece em "Aparelhos conectados" no celular                                               |

A lista completa está em [docs/12-infraestrutura.md](docs/12-infraestrutura.md).

## Primeiro uso

1. Entre no painel com a `APP_ACCESS_KEY`.
2. Em **WhatsApp**, clique em **Nova conexão**. Escolha se quer importar o histórico antigo ou só as mensagens novas.
3. No celular, abra **WhatsApp → Aparelhos conectados → Conectar um aparelho** e leia o QR code. Também dá para parear
   pelo código de 8 dígitos.
4. Configure a conexão na tela de detalhes, se quiser:
   - resposta automática por IA;
   - gravação e análise de ligações;
   - filtros de mídia e regras de retenção.
5. Para integrar outro sistema, defina a `API_KEY` e veja os endpoints em **API** (`/api-docs`).

> Gravar ligações e guardar mensagens envolve dados pessoais (LGPD). Avise os participantes e defina por quanto tempo
> os dados ficam guardados.

## Comandos

| Comando                        | O que faz                                                     |
| ------------------------------ | ------------------------------------------------------------- |
| `npm run dev`                  | Servidor de desenvolvimento com recarga automática            |
| `npm run build`                | Gera o build de produção em `build/`                          |
| `npm start`                    | Sobe o build de produção                                      |
| `npm test`                     | Roda os testes (use um banco separado, veja `.env.test`)      |
| `npm run typecheck`            | Verificação de tipos (servidor e interface)                   |
| `npm run lint`                 | Lint                                                          |
| `node ace migration:run`       | Aplica as migrations pendentes                                |
| `node ace whatsapp:rotate-key` | Troca as chaves do WhatsApp sem perder conexões nem mensagens |

## Versão

O Tolkien usa versões no formato **ANO.LANÇAMENTO.CORREÇÃO**:

- **ANO:** o ano do lançamento.
- **LANÇAMENTO:** o número do lançamento com novidades dentro do ano, começando em 1.
- **CORREÇÃO:** sobe a cada versão só com correções.

A versão atual é **2026.1.0**. Ela fica no campo `version` do `package.json` e aparece no rodapé do menu lateral do
painel.

## Licença

Software **proprietário e privado** de Vinicius Soares Domingos da Silva. Todos os direitos reservados.

O uso depende de autorização por escrito. **É proibido vender, revender, alugar, sublicenciar ou oferecer o software
como serviço pago.** Veja o texto completo em [LICENSE](LICENSE).
