# DocuFlow API

.NET 10 (LTS), PostgreSQL, EF Core e ASP.NET Identity.

## Estrutura

| Projeto | Papel |
|---|---|
| `src/DocuFlow.Domain` | Entidades e regras de negócio, sem dependências externas |
| `src/DocuFlow.Infrastructure` | EF Core, PostgreSQL, Identity, migrations |
| `src/DocuFlow.Api` | Endpoints HTTP |
| `tests/DocuFlow.Tests` | Testes das regras de domínio |

## Rodar localmente

1. Crie o usuário e o banco no PostgreSQL:

```sql
CREATE ROLE docuflow LOGIN PASSWORD 'defina-uma-senha';
CREATE DATABASE docuflow OWNER docuflow;
```

2. Guarde a connection string fora do código:

```powershell
dotnet user-secrets set "ConnectionStrings:DocuFlow" "Host=localhost;Port=5432;Database=docuflow;Username=docuflow;Password=defina-uma-senha" --project src/DocuFlow.Api
```

3. Aplique as migrations e suba a API:

```powershell
dotnet ef database update --project src/DocuFlow.Infrastructure --startup-project src/DocuFlow.Api
dotnet run --project src/DocuFlow.Api
```

4. Confira em `http://localhost:5076/saude`. Deve responder `{"status":"ok"}`.

## Comandos

```powershell
dotnet test DocuFlow.slnx
dotnet ef migrations add NomeDaMigration --project src/DocuFlow.Infrastructure --startup-project src/DocuFlow.Api --output-dir Persistence/Migrations
```

Senhas e chaves nunca vão para o repositório: use `user-secrets` em desenvolvimento e variáveis de ambiente em produção.
