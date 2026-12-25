# DocuMind AI

Plataforma web para gerenciamento e análise inteligente de documentos. Este monorepo contém as Etapas 6 a 10: processamento assíncrono, análise OpenAI, RAG, assistente e dashboard.

## Requisitos

- Python 3.11 ou superior
- Docker Desktop com Docker Compose
- Node.js 20.19 ou superior (ou 22.12+) e npm para o frontend

## Executar com Docker Compose

1. Na raiz do projeto, crie o arquivo local `.env`, ignorado pelo Git:

   ```powershell
   Copy-Item .env.example .env
   notepad .env
   ```

   Substitua `SECRET_KEY` por um segredo aleatório de pelo menos 32 caracteres. No PowerShell, gere um valor sem exibi-lo com:

   ```powershell
   $envPath = (Resolve-Path .env).Path
   $lines = [System.IO.File]::ReadAllLines($envPath)
   $secret = [guid]::NewGuid().ToString() + [guid]::NewGuid().ToString()
   for ($i = 0; $i -lt $lines.Length; $i++) {
       if ($lines[$i] -match '^SECRET_KEY=') { $lines[$i] = "SECRET_KEY=$secret" }
   }
   [System.IO.File]::WriteAllLines($envPath, $lines, [System.Text.UTF8Encoding]::new($false))
   Remove-Variable secret
   ```

2. No mesmo arquivo `.env` da raiz, preencha `OPENAI_API_KEY` com sua chave. Para o Compose local, essa é a fonte da variável que ele encaminha à API e ao worker; não coloque a chave em `frontend/.env`, não a inclua no código e não a envie pelo chat. O Compose lê `.env` automaticamente quando executado a partir da raiz. A API pode iniciar sem a chave, mas tarefas de IA falharão. Nunca inclua credenciais de usuário em prompts/logs.
3. Configure SMTP no `.env` para permitir recuperação de senha: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USERNAME`, `SMTP_PASSWORD`, `SMTP_SENDER` e `SMTP_USE_TLS`. Configure também `FRONTEND_URL` para a origem do frontend. Sem SMTP, a solicitação de recuperação mantém resposta genérica por segurança, mas o link não será entregue; o servidor registra a falha. Consulte `backend/.env.example`.
4. Para estimar custos, configure `OPENAI_INPUT_COST_PER_MILLION_USD` e `OPENAI_OUTPUT_COST_PER_MILLION_USD` com os preços atuais do modelo escolhido. Sem ambas as taxas, o campo de custo fica indisponível (`null`); tokens continuam sendo registrados.
5. Configure `OPENAI_EMBEDDING_COST_PER_MILLION_USD` para estimar custos de embeddings; o modelo padrão `text-embedding-3-small` gera vetores de 1536 dimensões.
6. Na pasta raiz do projeto, suba os serviços:

   ```powershell
   docker compose up --build
   ```

6. A API fica disponível em `http://localhost:8000`; a documentação interativa está em `http://localhost:8000/docs`.

O Compose inicia PostgreSQL com pgvector, Redis, API e worker Celery. Os documentos enviados ficam em `backend/uploads/`, fora do controle de versão. Em produção, use armazenamento privado apropriado e configure segredos fora do arquivo Compose.

No Compose de desenvolvimento (`docker-compose.yml`), as migrações são aplicadas automaticamente ao iniciar a API. Em produção, use a etapa única `migrate` descrita na seção de implantação. Para executar manualmente fora do Compose, na pasta `backend` com o banco configurado e acessível:

```powershell
alembic upgrade head
```

O gerenciamento de conta usa `GET/PATCH /api/v1/auth/me`, `POST /api/v1/auth/change-password`, `POST /api/v1/auth/password-reset-request` e `POST /api/v1/auth/password-reset`. A exclusão de documento usa `DELETE /api/v1/documents/{document_id}` e exige autenticação; documentos com tarefa ativa não podem ser removidos.

## Executar o frontend

Em outro terminal:

```powershell
cd frontend
npm install
Copy-Item .env.example .env
npm run dev
```

Abra `http://localhost:5173`. O frontend usa `VITE_API_URL` (padrão `http://localhost:8000`) para acessar a API. Acesse com sua conta ou crie uma nova na própria tela de login. Para produção, configure a URL da API e a lista separada por vírgula `FRONTEND_ORIGINS` com as origens autorizadas no backend.

Para explorar a interface sem cadastro ou backend, use **Explorar demonstração** na tela de login. O modo `/demo` usa dados fictícios apenas no navegador; uploads, conversas e alterações de perfil não são enviados à API nem persistidos.

## Implantação em VPS com HTTPS

A configuração de produção fica separada em `docker-compose.production.yml`. Ela publica somente as portas 80/443 do Caddy; frontend, API, PostgreSQL e Redis ficam sem portas publicadas. O Caddy emite e renova certificados HTTPS automaticamente. O frontend usa a mesma origem da API; o CORS aceita somente `https://DOMAIN`. A documentação OpenAPI fica desativada em produção.

Antes do deploy, aponte o DNS `A` (e, se usado, `AAAA`) do domínio para o IP da VPS e libere TCP 80/443 e UDP 443 no firewall. Na VPS Linux, na raiz do projeto:

```sh
cp .env.production.example .env.production
nano .env.production
mkdir -m 700 secrets
umask 077
DB_PASSWORD="$(openssl rand -hex 32)"
printf '%s' "$DB_PASSWORD" > secrets/db_password
printf 'postgresql+psycopg://documind:%s@db:5432/documind' "$DB_PASSWORD" > secrets/database_url
unset DB_PASSWORD
openssl rand -hex 32 | tr -d '\n' > secrets/secret_key
```

Edite `DOMAIN` em `.env.production` para o domínio real (`documind.example.com` é apenas um exemplo reservado, não use esse valor). A senha hexadecimal evita caracteres que precisariam de escape na URL. Crie `secrets/openai_api_key` com a chave real da OpenAI. Para não exibir a chave no terminal nem gravá-la no histórico do shell, use `read -rsp "OpenAI API key: " OPENAI_KEY; printf '%s' "$OPENAI_KEY" > secrets/openai_api_key; unset OPENAI_KEY`.

Crie `secrets/smtp_password` vazio se SMTP não for usado. Para habilitar envio de e-mail, configure os campos SMTP em `.env.production` e grave a senha sem exibi-la nem colocá-la no histórico do shell: `read -rsp "SMTP password: " SMTP_PASSWORD; printf '%s' "$SMTP_PASSWORD" > secrets/smtp_password; unset SMTP_PASSWORD`. Mantenha os arquivos de `secrets/` fora do Git. Como os segredos locais do Docker Compose são arquivos montados do host, não são um cofre criptografado: proteja o disco e o acesso de administradores da VPS, ou substitua-os por um gerenciador de segredos apropriado. Os arquivos de segredo da aplicação precisam ser legíveis pelo UID `10001` do container: após criá-los, aplique `chown 10001:10001 secrets/secret_key secrets/database_url secrets/openai_api_key secrets/smtp_password` e `chmod 400` nesses arquivos. O arquivo `secrets/db_password` é lido pelo container do PostgreSQL, que inicia como root.

Para backups S3, escolha um bucket/prefixo privado e preencha `BACKUP_S3_REPOSITORY` com o endereço Restic do provedor em `.env.production` (por exemplo, o formato `s3:https://ENDPOINT/BUCKET/PREFIX` para um endpoint S3 compatível) e ajuste `AWS_DEFAULT_REGION`. Crie as credenciais diretamente na VPS, sem enviá-las pelo chat:

```sh
read -rp "S3 access key ID: " S3_ACCESS_KEY_ID
printf '%s' "$S3_ACCESS_KEY_ID" > secrets/aws_access_key_id
unset S3_ACCESS_KEY_ID
read -rsp "S3 secret access key: " S3_SECRET_ACCESS_KEY; printf '\n'
printf '%s' "$S3_SECRET_ACCESS_KEY" > secrets/aws_secret_access_key
unset S3_SECRET_ACCESS_KEY
openssl rand -hex 32 | tr -d '\n' > secrets/restic_password
chown 34:34 secrets/db_password secrets/aws_access_key_id secrets/aws_secret_access_key secrets/restic_password
chmod 400 secrets/db_password secrets/aws_access_key_id secrets/aws_secret_access_key secrets/restic_password
```

Guarde uma cópia segura da senha em `secrets/restic_password` fora da VPS: sem ela, o conteúdo criptografado no bucket é irrecuperável. Restrinja a chave S3 ao bucket/prefixo dedicado a este projeto. O container de backup usa a conta `backup` (UID 34) da imagem PostgreSQL; os arquivos desse serviço, incluindo `db_password`, devem pertencer a esse UID. Após criar os segredos e preencher `BACKUP_S3_REPOSITORY`, valide a composição e inicialize o repositório Restic uma única vez:

```sh
docker compose --env-file .env.production -f docker-compose.production.yml config --quiet
docker compose --env-file .env.production -f docker-compose.production.yml run --rm --no-deps backup init
```

Os limites de CPU/memória e a concorrência do worker têm valores iniciais em `.env.production.example`; ajuste-os de acordo com RAM, CPU, tamanho de documentos e carga da VPS. O Compose registra logs JSON com rotação de 10 MB por arquivo e até 5 arquivos por serviço, define reinício `unless-stopped` nos serviços contínuos e aplica healthchecks para banco, Redis, prontidão da API (incluindo banco e Redis), worker Celery, frontend e acesso ao repositório de backup. Healthcheck marca containers como `unhealthy`, mas o Docker Compose não reinicia automaticamente um container somente por estar unhealthy; monitore `docker compose ps` e configure alerta externo sobre status/logs. A política de reinício recupera processos que encerram.

As migrações não são executadas pelo processo da API. Em cada deploy, rode a etapa única de migração antes de atualizar API/worker:

```sh
docker compose --env-file .env.production -f docker-compose.production.yml config --quiet
docker compose --env-file .env.production -f docker-compose.production.yml build api worker
docker compose --env-file .env.production -f docker-compose.production.yml run --build --rm migrate
docker compose --env-file .env.production -f docker-compose.production.yml up -d --build
```

Confira estado e logs depois do deploy:

```sh
docker compose --env-file .env.production -f docker-compose.production.yml ps
docker compose --env-file .env.production -f docker-compose.production.yml logs --tail=200 api worker migrate backup
```

O serviço `migrate` é uma tarefa efêmera e não entra no `up` normal; execute-o uma vez por release/deploy antes das instâncias da API. Assim, ao escalar API/worker para várias réplicas, nenhuma réplica tenta aplicar migrações concorrentemente. Se a migração falhar, pare o deploy e não atualize API/worker. O Redis usa AOF e volume próprio para recuperar o broker após reinício, com `noeviction` para não descartar silenciosamente tarefas da fila; ajuste `REDIS_MAXMEMORY` mantendo margem abaixo de `REDIS_MEMORY_LIMIT`. O healthcheck do backup testa rapidamente acesso ao repositório; para uma verificação completa de integridade do repositório, rode `docker compose --env-file .env.production -f docker-compose.production.yml run --rm --no-deps backup integrity-check` em uma janela operacional, pois essa operação pode gerar tráfego significativo no bucket.

O serviço `backup` da composição de produção grava backups criptografados do PostgreSQL e dos uploads no repositório S3. Por padrão, executa uma cópia diariamente, mantém 7 diárias, 4 semanais e 12 mensais, e testa a restauração semanalmente num PostgreSQL temporário com pgvector, isolado dentro de um container descartável. Os intervalos e a retenção podem ser ajustados em `.env.production`. A senha Restic é indispensável para recuperar os dados. Habilite versionamento no bucket se disponível, não aplique regras de lifecycle que removam objetos ativos do repositório Restic, e configure alertas externos para erros do serviço. A retenção dos snapshots é gerenciada por `restic forget --prune`.

Para conferir a execução e rodar backup/teste manualmente:

```sh
docker compose --env-file .env.production -f docker-compose.production.yml logs -f backup
docker compose --env-file .env.production -f docker-compose.production.yml run --rm --no-deps backup backup
docker compose --env-file .env.production -f docker-compose.production.yml run --rm --no-deps backup restore-test
```

`restore-test` verifica o dump, lista e extrai o arquivo de uploads em diretório temporário e restaura o banco em uma instância PostgreSQL descartável; não altera o banco ou uploads ativos. Isso testa a capacidade técnica de restauração, mas o plano de recuperação ainda deve ser exercitado por um operador. Os dumps do banco e dos uploads são feitos em sequência e não formam um snapshot atômico: arquivos enviados exatamente durante essa janela podem exigir novo envio após uma recuperação. Os volumes `document_uploads` e `postgres_data` persistem entre atualizações, mas não substituem os backups remotos. Trocar `secret_key` invalida os JWTs emitidos anteriormente. A configuração de desenvolvimento (`docker-compose.yml`) continua separada e não deve ser usada como configuração pública de produção.

## Executar localmente

Na pasta `backend`, crie um ambiente virtual, instale `requirements.txt`, copie `.env.example` para `.env`, ajuste `SECRET_KEY` e `DATABASE_URL`. Tenha PostgreSQL com pgvector e Redis ativos. Aplique a migração antes de iniciar a API:

```powershell
alembic upgrade head
python -m uvicorn app.main:app --reload
```

Inicie também Redis e o worker, em terminais separados:

```powershell
celery -A app.celery_app.celery_app worker --loglevel=info
```

## Fluxo das Etapas 6 a 9

1. Crie uma conta em `POST /api/v1/auth/register`, enviando `name`, `email` e `password`. O nome é limitado a 120 caracteres; nomes somente com espaços são rejeitados.
2. Autentique-se em `POST /api/v1/auth/token` usando formulário `username` (e-mail) e `password`; envie o token como `Bearer`.
3. Envie `POST /api/v1/documents` como `multipart/form-data`, no campo `file`. Formatos permitidos: PDF, DOCX e TXT; tamanho máximo: 25 MiB.
4. Consulte `GET /api/v1/documents` para acompanhar os estados de extração, análise de IA e embeddings (`pending`, `processing`, `completed` ou `failed`).
5. Com `OPENAI_API_KEY`, o worker analisa o documento e gera embeddings dos trechos. A resposta da listagem inclui resumo, categoria, informações-chave, modelos, contagens de tokens e custos estimados quando as taxas foram configuradas.
6. Faça perguntas via `POST /api/v1/qa/ask`, usando o mesmo token:

   ```json
   {
     "question": "Qual é o prazo de vigência?"
   }
   ```

   `document_id` pode ser incluído com um UUID real para limitar a consulta a um documento. Sem ele, a busca consulta documentos processados e indexados pertencentes ao usuário autenticado. A resposta retorna as citações usadas, com arquivo, número da página (quando disponível), trecho e similaridade. Se não houver evidências suficientes, a resposta informa isso e não apresenta citações.
7. Ou use a interface em `/assistant`. Ela lista documentos indexados, cria conversas e permite escolher entre conversa, comparação (mínimo de dois documentos), extração de informações e relatório. Conversas e mensagens são persistidas; respostas armazenam as citações e podem receber feedback positivo ou negativo. Os endpoints estão sob `/api/v1/assistant`.
8. A página `/dashboard` mostra documentos por status e categoria, consultas, tokens, custos estimados e atividade recente. O endpoint `GET /api/v1/dashboard` aceita `period=7d|30d|90d|all`, `category` e `status`; todos os resultados são limitados ao usuário autenticado. Os indicadores respondem aos filtros; as categorias sem classificação não entram no gráfico de categorias.

Documentos, trechos e resultados da pesquisa são isolados pelo usuário autenticado; as consultas vetoriais aplicam o filtro de proprietário antes de recuperar fontes. O worker mantém a página para PDFs; DOCX e TXT usam `null`. A análise usa Structured Outputs e os embeddings são indexados no pgvector com busca por distância cosseno. O contexto marca texto dos documentos como conteúdo não confiável e instrui o modelo a ignorar comandos nele; isso reduz riscos de prompt injection, mas não constitui uma garantia contra todas as formas de ataque. OCR é uma extensão planejada, mas ainda não implementada.

Para responder perguntas, os trechos recuperados, a pergunta e, no assistente, até dez mensagens anteriores da conversa são enviados à OpenAI. O endpoint direto `/api/v1/qa/ask` não persiste pergunta/resposta; o assistente persiste mensagens e citações no banco. A aplicação também registra usuário, documento quando específico, operação, modelo, tokens e custo estimado. Verifique as políticas de dados do provedor e não envie documentos que você não está autorizado a processar.

## Testes

```powershell
cd backend
python -m pytest
```

## Escopo atual

Implementados: base FastAPI, cadastro/login JWT, persistência SQLAlchemy, migrações Alembic, upload privado, extração PDF/DOCX/TXT, chunks com metadados, Celery/Redis, estados e retentativas; integração OpenAI para análise, embeddings, recuperação semântica e respostas com fontes; registro de uso/token e estimativa de custos configurável; interface React/TypeScript, conversas e mensagens persistidas, comparação, extração, relatórios, feedback e dashboard com filtros por período, categoria e status.

Ainda não implementados: OCR. O cadastro armazena nome, e-mail e senha; nomes de contas existentes antes da migração permanecem não informados. O backend permite consultar e editar perfil, trocar e recuperar senha (recuperação requer SMTP configurado), e excluir documentos concluídos ou com falha. A exclusão de documentos pendentes/em processamento é bloqueada até a conclusão. Consulte `backend/.env.example` para configurar o backend e `frontend/.env.example` para a URL da API.

Os testes do frontend podem ser executados com `npm test` na pasta `frontend`; para validar a compilação, use `npm run build`.

## Referências da integração OpenAI

- [OpenAI Python SDK](https://github.com/openai/openai-python)
- [Structured Outputs](https://developers.openai.com/api/docs/guides/structured-outputs)
- [OpenAI Embeddings](https://developers.openai.com/api/docs/guides/embeddings)
- [pgvector para Python e SQLAlchemy](https://github.com/pgvector/pgvector-python)
