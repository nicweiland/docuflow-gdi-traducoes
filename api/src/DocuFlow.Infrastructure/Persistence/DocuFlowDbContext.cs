using DocuFlow.Domain;
using DocuFlow.Infrastructure.Identity;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Identity.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore;

namespace DocuFlow.Infrastructure.Persistence;

public class DocuFlowDbContext(DbContextOptions<DocuFlowDbContext> options)
    : IdentityDbContext<AppUser, IdentityRole<Guid>, Guid>(options)
{
    public const string SequenciaProcesso = "seq_processo";
    public const string SequenciaPedido = "seq_pedido";

    public DbSet<Cliente> Clientes => Set<Cliente>();
    public DbSet<Processo> Processos => Set<Processo>();
    public DbSet<ItemChecklist> Itens => Set<ItemChecklist>();
    public DbSet<VersaoArquivo> Versoes => Set<VersaoArquivo>();
    public DbSet<EventoProcesso> Eventos => Set<EventoProcesso>();
    public DbSet<PedidoTraducao> Pedidos => Set<PedidoTraducao>();
    public DbSet<RegistroAuditoria> Auditoria => Set<RegistroAuditoria>();

    protected override void ConfigureConventions(ModelConfigurationBuilder configurationBuilder)
    {
        configurationBuilder.Properties<Perfil>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<StatusItem>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<TipoDocumento>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<AutorEvento>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<TipoPedido>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<StatusPedido>().HaveConversion<string>().HaveMaxLength(20);
        configurationBuilder.Properties<SentidoTraducao>().HaveConversion<string>().HaveMaxLength(20);
    }

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        base.OnModelCreating(modelBuilder);

        modelBuilder.HasSequence<int>(SequenciaProcesso).StartsAt(2001);
        modelBuilder.HasSequence<int>(SequenciaPedido).StartsAt(301);

        modelBuilder.Entity<AppUser>(e =>
        {
            e.Property(u => u.Nome).HasMaxLength(80).IsRequired();
        });

        modelBuilder.Entity<Cliente>(e =>
        {
            e.ToTable("clientes");
            e.HasKey(c => c.Id);
            e.Property(c => c.Nome).HasMaxLength(80).IsRequired();
            e.Property(c => c.Telefone).HasMaxLength(20).IsRequired();
            e.Property(c => c.Email).HasMaxLength(254);
            e.HasIndex(c => c.Telefone);
            e.HasMany(c => c.Processos).WithOne().HasForeignKey(p => p.ClienteId).OnDelete(DeleteBehavior.Restrict);
        });

        modelBuilder.Entity<Processo>(e =>
        {
            e.ToTable("processos");
            e.HasKey(p => p.Id);
            e.Property(p => p.Numero).HasMaxLength(20).IsRequired();
            e.Property(p => p.Pais).HasMaxLength(40).IsRequired();
            e.Property(p => p.Servico).HasMaxLength(120).IsRequired();
            e.HasIndex(p => p.Numero).IsUnique();
            e.HasIndex(p => p.ResponsavelId);
            e.HasOne<AppUser>().WithMany().HasForeignKey(p => p.ResponsavelId).OnDelete(DeleteBehavior.SetNull);
            e.HasMany(p => p.Itens).WithOne().HasForeignKey(i => i.ProcessoId).OnDelete(DeleteBehavior.Cascade);
            e.HasMany(p => p.Historico).WithOne().HasForeignKey(h => h.ProcessoId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<ItemChecklist>(e =>
        {
            e.ToTable("itens_checklist");
            e.HasKey(i => i.Id);
            e.Property(i => i.Titulo).HasMaxLength(120).IsRequired();
            e.Property(i => i.Pessoa).HasMaxLength(80).IsRequired();
            e.Property(i => i.MotivoCorrecao).HasMaxLength(500);
            e.HasIndex(i => new { i.ProcessoId, i.Status });
            e.HasOne<AppUser>().WithMany().HasForeignKey(i => i.RevisorId).OnDelete(DeleteBehavior.SetNull);
            e.HasMany(i => i.Versoes).WithOne().HasForeignKey(v => v.ItemId).OnDelete(DeleteBehavior.Cascade);
        });

        modelBuilder.Entity<VersaoArquivo>(e =>
        {
            e.ToTable("versoes_arquivo");
            e.HasKey(v => v.Id);
            e.Property(v => v.NomeOriginal).HasMaxLength(255).IsRequired();
            e.Property(v => v.ChaveArmazenamento).HasMaxLength(500).IsRequired();
            e.Property(v => v.TipoConteudo).HasMaxLength(100).IsRequired();
            e.Property(v => v.HashSha256).HasMaxLength(64).IsRequired();
            e.HasIndex(v => new { v.ItemId, v.Numero }).IsUnique();
        });

        modelBuilder.Entity<EventoProcesso>(e =>
        {
            e.ToTable("eventos_processo");
            e.HasKey(h => h.Id);
            e.Property(h => h.Texto).HasMaxLength(1000).IsRequired();
            e.HasIndex(h => new { h.ProcessoId, h.Quando });
        });

        modelBuilder.Entity<PedidoTraducao>(e =>
        {
            e.ToTable("pedidos");
            e.HasKey(p => p.Id);
            e.Property(p => p.Numero).HasMaxLength(20).IsRequired();
            e.Property(p => p.Descricao).HasMaxLength(200).IsRequired();
            e.Property(p => p.Idioma).HasMaxLength(40);
            e.Property(p => p.Valor).HasPrecision(12, 2);
            e.HasIndex(p => p.Numero).IsUnique();
            e.HasIndex(p => p.Status);
            e.HasOne<Cliente>().WithMany().HasForeignKey(p => p.ClienteId).OnDelete(DeleteBehavior.Restrict);
            e.HasOne<Processo>().WithMany().HasForeignKey(p => p.ProcessoId).OnDelete(DeleteBehavior.SetNull);
        });

        modelBuilder.Entity<RegistroAuditoria>(e =>
        {
            e.ToTable("auditoria");
            e.HasKey(a => a.Id);
            e.Property(a => a.Acao).HasMaxLength(60).IsRequired();
            e.Property(a => a.Entidade).HasMaxLength(60).IsRequired();
            e.Property(a => a.EntidadeId).HasMaxLength(64);
            e.Property(a => a.Origem).HasMaxLength(64);
            e.HasIndex(a => a.Quando);
        });
    }
}
