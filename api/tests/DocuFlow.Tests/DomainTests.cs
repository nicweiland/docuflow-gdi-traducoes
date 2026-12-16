using DocuFlow.Domain;

namespace DocuFlow.Tests;

public class ProcessoTests
{
    private static readonly DateTimeOffset Agora = new(2026, 12, 16, 12, 0, 0, TimeSpan.Zero);
    private static readonly Guid Revisor = Guid.NewGuid();

    private static VersaoArquivo.Dados Pdf(long tamanho = 1_000, string tipo = "application/pdf") =>
        new("certidao.pdf", "casos/p-1/item/v1.pdf", tipo, tamanho, "abc123");

    private static (Processo Processo, ItemChecklist Item) NovoCaso()
    {
        var processo = Processo.Abrir("P-1", Guid.NewGuid(), "Portugal", "Cidadania portuguesa", null, Agora);
        var item = processo.AdicionarItem("Certidão de nascimento", TipoDocumento.Nascimento, "Titular", false, true, Agora);
        return (processo, item);
    }

    [Fact]
    public void Receber_arquivo_marca_o_item_como_recebido_e_cria_versao()
    {
        var (processo, item) = NovoCaso();

        processo.ReceberArquivo(item.Id, Pdf(), AutorEvento.Cliente, Agora);
        processo.ReceberArquivo(item.Id, Pdf(), AutorEvento.Equipe, Agora);

        Assert.Equal(StatusItem.Recebido, item.Status);
        Assert.Equal([1, 2], item.Versoes.Select(v => v.Numero));
    }

    [Fact]
    public void Aprovar_exige_item_em_conferencia()
    {
        var (processo, item) = NovoCaso();
        processo.ReceberArquivo(item.Id, Pdf(), AutorEvento.Equipe, Agora);

        Assert.Throws<DomainException>(() => processo.Aprovar(item.Id, Revisor, Agora));

        processo.EnviarParaConferencia(item.Id, Agora);
        processo.Aprovar(item.Id, Revisor, Agora);

        Assert.Equal(StatusItem.Aprovado, item.Status);
        Assert.True(processo.DocumentacaoCompleta);
    }

    [Fact]
    public void Solicitar_correcao_exige_motivo_e_novo_arquivo_limpa_o_motivo()
    {
        var (processo, item) = NovoCaso();
        processo.ReceberArquivo(item.Id, Pdf(), AutorEvento.Cliente, Agora);
        processo.EnviarParaConferencia(item.Id, Agora);

        Assert.Throws<DomainException>(() => processo.SolicitarCorrecao(item.Id, "  ", Revisor, Agora));

        processo.SolicitarCorrecao(item.Id, "Imagem cortada", Revisor, Agora);
        Assert.Equal(StatusItem.Corrigir, item.Status);
        Assert.Equal(1, processo.Pendentes);

        processo.ReceberArquivo(item.Id, Pdf(), AutorEvento.Cliente, Agora);
        Assert.Equal(StatusItem.Recebido, item.Status);
        Assert.Null(item.MotivoCorrecao);
    }

    [Theory]
    [InlineData("application/x-msdownload", 1_000)]
    [InlineData("application/pdf", 0)]
    [InlineData("application/pdf", 27_000_000)]
    public void Arquivo_invalido_e_recusado(string tipo, long tamanho)
    {
        var (processo, item) = NovoCaso();

        Assert.Throws<DomainException>(() => processo.ReceberArquivo(item.Id, Pdf(tamanho, tipo), AutorEvento.Cliente, Agora));
        Assert.Empty(item.Versoes);
    }

    [Fact]
    public void Nome_do_arquivo_e_reduzido_ao_nome_sem_caminho()
    {
        var (processo, item) = NovoCaso();
        var dados = Pdf() with { NomeOriginal = @"..\..\segredo\certidao.pdf" };

        processo.ReceberArquivo(item.Id, dados, AutorEvento.Equipe, Agora);

        Assert.Equal("certidao.pdf", item.Versoes.Single().NomeOriginal);
    }
}

public class ClienteEPedidoTests
{
    private static readonly DateTimeOffset Agora = new(2026, 12, 16, 12, 0, 0, TimeSpan.Zero);

    [Theory]
    [InlineData("", "21999990000")]
    [InlineData("Maria", "2199")]
    public void Cliente_invalido_e_recusado(string nome, string telefone)
    {
        Assert.Throws<DomainException>(() => Cliente.Cadastrar(nome, telefone, null, false, Agora));
    }

    [Fact]
    public void Consentimento_registra_a_data()
    {
        var comConsentimento = Cliente.Cadastrar("Maria Souza", "(21) 99999-0000", "", true, Agora);
        var semConsentimento = Cliente.Cadastrar("João Souza", "(21) 99999-0001", null, false, Agora);

        Assert.Equal(Agora, comConsentimento.ConsentimentoEm);
        Assert.Null(comConsentimento.Email);
        Assert.Null(semConsentimento.ConsentimentoEm);
    }

    [Fact]
    public void Pedido_avanca_ate_concluido_e_para()
    {
        var pedido = PedidoTraducao.CriarProposta("T-1", TipoPedido.Traducao, Guid.NewGuid(), null, "Certidão", "Italiano",
            SentidoTraducao.ParaPortugues, 2, true, new DateOnly(2026, 12, 30), 180m, Agora);

        while (pedido.Avancar(Agora))
        {
        }

        Assert.Equal(StatusPedido.Concluido, pedido.Status);
        Assert.False(pedido.Avancar(Agora));
    }
}
