# Sistema de Gestão de Ordens de Venda (`ovgs-platform-suzano`) | Referência rápida da API

## Conteúdo

<!-- TOC -->

- [Sistema de Gestão de Ordens de Venda ovgs-platform-suzano | Referência rápida da API](#sistema-de-gest%C3%A3o-de-ordens-de-venda-ovgs-platform-suzano--refer%C3%AAncia-r%C3%A1pida-da-api)
    - [Conteúdo](#conte%C3%BAdo)
        - [Clientes — /api/v1/customers](#clientes--apiv1customers)
        - [Tipos de transporte — /api/v1/transportation-types](#tipos-de-transporte--apiv1transportation-types)
        - [Items de ordem — /api/v1/items](#items-de-ordem--apiv1items)
        - [Ordens de venda — /api/v1/orders](#ordens-de-venda--apiv1orders)
        - [Auditoria — /api/v1/audit](#auditoria--apiv1audit)
        - [Testes exploratórios de API](#testes-explorat%C3%B3rios-de-api)
            - [Criando um tipo de transporte](#criando-um-tipo-de-transporte)
            - [Criando um cliente e autorizando um tipo de transporte para o mesmo](#criando-um-cliente-e-autorizando-um-tipo-de-transporte-para-o-mesmo)
            - [Criando uma ordem de venda](#criando-uma-ordem-de-venda)
            - [Alterando o status de uma ordem de venda](#alterando-o-status-de-uma-ordem-de-venda)
            - [Rastreando eventos de auditoria](#rastreando-eventos-de-auditoria)
    - [O que deseja fazer?](#o-que-deseja-fazer)

<!-- /TOC -->

### Clientes — `/api/v1/customers`

| Método | Caminho   | Descrição                       |
|--------|-----------|---------------------------------|
| POST   | `/`       | Cria um cliente                 |
| GET    | `/`       | Lista clientes (name, document) |
| GET    | `/:id`    | Retorna detalhes de cliente     |
| PATCH  | `/:id`    | Edita um cliente                |

### Tipos de transporte — `/api/v1/transportation-types`

| Método | Caminho   | Descrição                       |
|--------|-----------|---------------------------------|
| POST   | `/`       | Registra tipo (CAMINHAO, etc.)  |
| GET    | `/`       | Lista tipos                     |
| GET    | `/:id`    | Retorna detalhes de um tipo     |
| PATCH  | `/:id`    | Edita tipo                      |

### Items de ordem — `/api/v1/items`

| Método | Caminho   | Descrição                        |
|--------|-----------|----------------------------------|
| POST   | `/`       | Cria um item (SKU)               |
| GET    | `/`       | Lista itens (sku, name, cat.)    |
| PATCH  | `/:id`    | Edita um item                    |

### Ordens de venda — `/api/v1/orders`

| Método | Caminho           | Descrição                               |
|--------|-------------------|-----------------------------------------|
| POST   | `/`               | Create order                            |
| GET    | `/`               | List orders (status/customer/type/date) |
| GET    | `/:id`            | Order detail                            |
| PATCH  | `/:id/status`     | Advance FSM status                      |
| POST   | `/:id/schedule`   | Set delivery date & window              |
| PATCH  | `/:id/reschedule` | Change delivery schedule                |
| GET    | `/:id/audit`      | Full audit trail for order              |

### Auditoria — `/api/v1/audit`

| Método | Caminho | Parâmetros                             | Dsscrição                     |
|--------|---------|----------------------------------------|-------------------------------|
| GET    | `/`     | affectedEntityId, actionType, from, to | Consulta eventos de auditoria |

---

> [!NOTE]
>
> A documentação interativa completa da API RESTful (Swagger UI) referenciada aqui pode ser acessada através de um navegador (com a plataforma em execução) via [http://localhost:3000/api/docs](http://localhost:3000/api/docs)


### Testes exploratórios de API

Para efeito de testes exploratórios rápidos, seguem aqui algums estrutura de requisições HTTP, usando cURL, de modo que o desenvolvedor possa realizar esses testes, i.e. _quick smoke test_. Com efeito, em sequência, as seguintes requisições podem ser realizadas à API:

#### 1. Criando um tipo de transporte

```bash
curl -X POST http://localhost:3000/api/v1/transportation-types \
  -H 'Content-Type: application/json' \
  -d '{"code":"CAMINHAO","description":"Caminhão toco 3/4","maxWeightKg":8000}'
```

#### 2. Criando um cliente e autorizando um tipo de transporte para o mesmo

```bash
# 2. Create a customer and authorize the type
curl -X POST http://localhost:3000/api/v1/customers \
  -H 'Content-Type: application/json' \
  -d '{"name":"Empresa ABC","document":"12345678000199","authorizedTransportTypeIds":["<type-id>"]}'
```

#### 3. Criando uma ordem de venda

```bash
# 3. Create a shipping order
curl -X POST http://localhost:3000/api/v1/orders \
  -H 'Content-Type: application/json' \
  -d '{"customerId":"<cust-id>","transportationTypeId":"<type-id>","items":[{"itemId":"<item-id>","quantity":2}]}'
```

#### 4. Alterando o status de uma ordem de venda

```bash
# 4. Advance status
curl -X PATCH http://localhost:3000/api/v1/orders/<order-id>/status \
  -H 'Content-Type: application/json' \
  -d '{"status":"PLANNED"}'
```

#### 5. Rastreando eventos de auditoria

```bash
curl http://localhost:3000/api/v1/orders/<order-id>/audit
```

---

## O que deseja fazer?

- [Voltar ao topo](#conteúdo)
- [Voltar à raiz](../../../README.md)
- [Visão de arquitetura](./architecture-specs.md)
- [[SPIKE] Estado de uma ordem de venda](./alternative-fsms-specs.md)
