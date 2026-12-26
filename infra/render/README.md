# Demonstração grátis (Render + Neon)

Ambiente para mostrar o Clivyra a possíveis clientes. **Só dados fictícios**: nunca cadastre pacientes reais aqui.

A web, a API, as migrations e os dados fictícios rodam em um único container (`start.mjs`), e só a web fica exposta na internet. O banco fica no Neon.

## Criar o ambiente (uma vez)

1. **Neon** ([console.neon.tech](https://console.neon.tech)): crie um projeto na região **AWS US East 1 (N. Virginia)**, a mais próxima do Render. Em **Connect**, desligue **Connection pooling** e copie a connection string.
2. **Render** ([abrir o Blueprint](https://render.com/deploy?repo=https://github.com/nfers/clivyra)): autorize o acesso ao repositório. O `render.yaml` da `master` já define o serviço no plano grátis. Preencha:
   - `DATABASE_URL`: a connection string do Neon.
   - `DEMO_PASSWORD`: a senha dos três acessos abaixo. De 12 a 128 caracteres, misturando pelo menos três tipos: minúscula, maiúscula, número e símbolo.
3. **GitHub**: no Render, copie a URL em **Settings → Deploy Hook** e salve como o secret `RENDER_DEMO_DEPLOY_HOOK_URL` em [Settings → Secrets → Actions](https://github.com/nfers/clivyra/settings/secrets/actions).

O primeiro deploy começa ao criar o serviço. Depois, merge na `master` não publica nada.

## Publicar uma versão

```bash
git checkout master && git pull
git tag -a 0.1.0-dev -m "demo 0.1.0"
git push origin 0.1.0-dev
```

A tag `X.Y.Z-dev` aciona `.github/workflows/deploy-demo.yml`, que pede ao Render o deploy daquele commit. O workflow confirma só o pedido; o resultado aparece no painel do Render.

## Acessos

Entre em `https://<endereço do serviço>/login`. Todos usam a `DEMO_PASSWORD`.

| E-mail | Papel |
| --- | --- |
| `dona@studioaurora.example` | Dona do studio (vê tudo) |
| `profissional@studioaurora.example` | Profissional |
| `recepcao@studioaurora.example` | Recepção |

Para trocar a senha, mude `DEMO_PASSWORD` no Render. Ela é aplicada quando o serviço reiniciar.

## Limites

- O serviço dorme após 15 minutos sem uso. Abra o endereço alguns minutos antes de apresentar.
- E-mails não são enviados (`MAILER_DRIVER=noop`): convite e recuperação de senha não chegam.
- Arquivos enviados, como o logo, somem a cada reinício, e a URL assinada para baixá-los aponta para dentro do container.
- Os limites de requisições por IP valem para todos os visitantes juntos, porque a API recebe tudo da web local.
- O que os visitantes mudarem fica salvo. Para recomeçar, crie outro banco no Neon e troque `DATABASE_URL`.
- Para mudar os dados fictícios, edite `apps/api/src/demo/seed-demo.ts` e aumente `SEED_VERSION`.

## Testar localmente

```bash
docker build -f infra/render/Dockerfile -t clivyra-demo .
docker run --rm --env-file <arquivo com as variáveis do render.yaml> -p 10000:10000 --cpus 0.1 --memory 512m clivyra-demo
```
