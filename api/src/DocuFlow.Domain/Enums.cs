namespace DocuFlow.Domain;

public enum Perfil
{
    Administrador = 1,
    Atendimento = 2,
    Tradutor = 3,
    Revisor = 4,
}

public enum StatusItem
{
    Pendente = 1,
    Recebido = 2,
    Conferencia = 3,
    Corrigir = 4,
    Aprovado = 5,
    Rejeitado = 6,
}

public enum TipoDocumento
{
    Nascimento = 1,
    Casamento = 2,
    Obito = 3,
    Identidade = 4,
    Apostila = 5,
    Diploma = 6,
}

public enum AutorEvento
{
    Cliente = 1,
    Equipe = 2,
    Sistema = 3,
}

public enum TipoPedido
{
    Traducao = 1,
    Apostila = 2,
    Legalizacao = 3,
    Notarial = 4,
}

public enum StatusPedido
{
    Orcamento = 1,
    Aprovacao = 2,
    Pagamento = 3,
    Execucao = 4,
    Revisao = 5,
    Concluido = 6,
}

public enum SentidoTraducao
{
    ParaPortugues = 1,
    DoPortugues = 2,
}
