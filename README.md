# Sistema de Gestão de Ordens de Venda (`ovgs-platform-suzano`)

![CI | Code Analysis](https://github.com/lwglg/ovgs-platform-suzano/actions/workflows/ci.yml/badge.svg)

Web service que fornece uma API RESTful para o gerenciamento de ordens de vendas. Parte prática da avaliação técnica para a posição de Engenheiro de Software Sênior na Suzano.

## Conteúdo

- [Sistema de Gestão de Ordens de Venda (`ovgs-platform-suzano`)](#sistema-de-gestão-de-ordens-de-venda-ovgs-platform-suzano)
  - [Conteúdo](#conteúdo)
  - [Preliminares](#preliminares)
  - [O projeto](#o-projeto)
    - [Topologia](#topologia)
    - [Ambientes](#ambientes)
      - [Desenvolvimento](#desenvolvimento)
      - [Produção](#produção)
  - [Manipulação do projeto](#manipulação-do-projeto)
    - [Startup](#startup)
      - [Desenvolvimento](#desenvolvimento-1)
    - [Shutdown](#shutdown)
  - [O que deseja fazer?](#o-que-deseja-fazer)


## Preliminares

Esse projeto foi desenvolvido utilizando as seguintes ferramentas:


- Node.js, versão 24.12.0 ou superior; 
- - Node Version Manager (`nvm`): Utilizado para instalar o Node.js localmente. Instruções para a instalação do gerenciador encontram-se [aqui](https://github.com/nvm-sh/nvm#installing-and-updating).
  - [PNPM (`pnpm`)](https://pnpm.io/pt/installation): Consome os arquivos [`backend/package.json`](./backend/package.json) e [`backend/pnpm=lock.yaml`](./backend/pnpm-lock.yaml) para instalar as dependências e manter o histórico de versionamento das mesmas.
- [Docker Engine](https://docs.docker.com/engine/install/ubuntu/): v29.5.3 (build d1c06ef) ou superior:
    - [Comando `docker` sem ser `sudo`](https://docs.docker.com/engine/install/linux-postinstall/). Opcional;
- [Docker Compose](https://docs.docker.com/compose/install/linux/): v5.1.4 ou superior;
- [GNU Make](https://www.gnu.org/software/make/): v4.3 ou superior.


Com o `nvm` devidamente instalado e configurado, deverão ser instalada a versão do Node.js adequada e as dependências de projeto do backend. Com efeito, na raíz do projeto, executar:

- Construção do ambiente virtual:
```bash
uv python install 3.12.9
uv venv
```

- Activating the local environment (optional):
```bash
source .venv/bin/activate
```

- Instalando packages:
```bash
uv pip install -r pyproject.toml
```

## O projeto

### Topologia

Em experiências profissionais pregressas, nas quais o ecossistema do Docker havia sido implantado, desenvolvi e ao longo do tempo aperfeiçoei uma infrestrutura de de declarações de imagens, manifestos de serviços e o encadeamento lógico dos scripts que consomem esses recursos. Utiliza simplesmente a estrutura que o próprio `make` proporciona para convergir comandos que executam tarefas que manipulam a base de código (e.g. `build`, `clear`), com a diferença de que a estrutura do Docker Compose foi encaixada na mesma.

Para este projeto em particular, adaptei esse esquema da seguinte forma:


```bash
./infra
├── docker
│   ├── develop                     # Infra do ambiente de desenvolvimento (similar para produção)
│   │   ├── backend                 # Sistema distribuído que compoe o backend (event-driven)
│   │   ├── msgbroker               # Serviço BATS JetStream
│   │   ├── database                # Serviço PostgreSQl
│   │   └── docker-compose.yml      # Declaração dos serviços em manifesto YAML
│   └── production                  # Estrutura similar para produção)
│       └── ...
├── resources                       # Recursos estáticos associados à documentação do projeto e correlatos
├── backend                         # Implementação NestJS do backend propriamente dita
├── scripts                         # Pasta com scripts que facilitam a automação do projeto
├── Makefile                        # Agrega os comandos 'make' que facilitam a manipulação do Docker Compose e dos scripts na pasta supracitada
└── README.md                       # Raíz da documentação
```


Através do `make`, via scripts de automação do Docker Compose implementados em um [Makefile](./Makefile), na raíz do projeto. Para conferir a documentação de cada script, basta executar no terminal

```bash
make                                        # Sem nenhum comando, executa o fallback 'help'
make help                                   # Explicitamente, mostra a documentação
```

### Ambientes

#### Desenvolvimento

O ambiente de desenvolvimento, construído nesse repositório, foi pensado de forma a simular a integração entre os potenciais serviços distribuídos que podem compôr a platorma de software. O diagrama abaixo ilustra como se dá esta integração.

- Manifesto dos serviços para este ambiente: [`./infra/docker/develop/docker-compose.yml`](./infra/docker/develop/docker-compose.yml)

Abaixo uma representação diagramática dessa estrutura.

<details>
<summary>Mostrar diagrama da topologia</summary>

![Topologia do projeto - DEV](./resources/docs/images/docker-topology-develop.png)

</details>

> [!NOTE]
> Esse diagrama foi gerado com o [`docker-compose-viz`](https://github.com/pmsipilot/docker-compose-viz), que é um gerador de grafos direcionados, que recebe como entrada o manifesto YML do Docker Compose para os serviços em questão. Para gerar ou atualizar o diagrama acima, basta executar:
> 
> ```bash
> make topology
> ```

Segue abaixo uma listagem das assinaturas de URL, para as diferentes redes:

<table>
    <thead>
        <tr>
            <th>Serviço</th>
            <th>descrição</th>
            <th>Protocolos</th>
            <th>URL externa</th>
            <th>URL interna</th>
        </tr>
    </thead>
    <tbody>
        <tr>
            <td>backend</td>
            <td>Aplicação de backend, formada por microsserviços NestJS</td>
            <td>TCP,HTTP</td>
            <td>http://localhost:3000</td>
            <td>http://backend:3000</td>
        </tr>
        <tr>
            <td>database</td>
            <td>Servidor de banco de dados relacional, em PostgreSQL</td>
            <td>TCP</td>
            <td>tcp://localhost:5000</td>
            <td>tcp://database:5000</td>
        </tr>
        <tr>
            <td>msgbroker</td>
            <td>Serviço de negociação de mensagens de eventos (message bus/broker), usando NATS Jetstream</td>
            <td>TCP,HTTP</td>
            <td>
              - tcp://localhost:4222 (para envio de mensagens) <br/>
              - http://localhost:6222 (roteamento de cluster) <br/>
              - http://localhost:8222 (monitoramento HTTP via API RESTful) <br/>
            </td>
            <td>
              - tcp://msgbroker:4222 <br/>
              - http://msgbroker:6222 <br/>
              - http://msgbroker:8222 <br/>
            </td>
        </tr>
    </tbody>
</table>

> [!IMPORTANT]
> - Concernindo as URLs supracitadas, as **externas** são classificadas assim pois são **externas à rede do Docker**, e.g. quando a aplicação FastAPI está sendo rodada localmente na máquina.
> - Similarmente, uma URL é dita **interna** pois é **interna à rede do Docker**, e.g. quando tanto a aplicação Spring Boot quanto o servidor MySQL estão rodando em seus conteineres, um se comunicando com o outro via TCP.

#### Produção

Trabalho em progresso. Para todos os efeitos, possui uma estrutura de declarações de imagens e serviços similar à do ambiente de desenvolvido, com a diferença de que a estrutura de cada `Dockerfile` é otimizada para um cenario de produção, i.e. alta demanda, requerendo alto desempenho.


## Manipulação do projeto

### Startup

Na raíz do projeto, execute os seguintes comandos:

#### Desenvolvimento

```bash
$ make build env=dev                # Realiza o build das imagens de todos os serviços, em ./infra/docker/develop/[nome-do-serviço]/Dockerfile
$ make start env=dev c=database     # Inicia o banco de dados PostgreSQL, em modo detached (sem logs)  
$ make start env=dev c=msgbroker    # Inicia o message broker NATS, em modo detached (sem logs)
$ make start env=dev c=backend      # Iniciam os serviços NestJS, em modo detached (sem logs)
```

> [!IMPORTANT]
> Para se certificar de que os conteineres foram de fato devidamente iniciados e na escuta das portas corretas, basta executar o comando `make ps env=[dev | prod]`.
> Para ver os logs de um conteiner específico, execute `make logs env=[dev | prod] c=[nome-do-serviço]`.

### Shutdown

Similarmente, para ambos os ambientes, de modo a encerrar a execução de todos os contêineres, basta rodar:

```bash
make stop env=[dev | prod]          # Interrompe todos os contêineres para um ambiente
make clean env=[dev | prod]         # Opcional. Remove os contêineres e a network associadas aos serviços do ambiente
```

---

## O que deseja fazer?

- [Voltar para TOC](#11-toc)
- [Visão de arquitetura](./resources/docs/md/architecture-specs.md)
- [Regras de negó©io](./resources/docs/md/business-logic-specs.md)
