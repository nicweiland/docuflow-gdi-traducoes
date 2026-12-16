using DocuFlow.Domain;
using DocuFlow.Infrastructure;
using DocuFlow.Infrastructure.Persistence;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.EntityFrameworkCore;

var builder = WebApplication.CreateBuilder(args);

builder.Services.AddDocuFlowInfrastructure(builder.Configuration);
builder.Services.AddProblemDetails();

var app = builder.Build();

app.UseExceptionHandler(handler => handler.Run(async context =>
{
    var erro = context.Features.Get<IExceptionHandlerFeature>()?.Error;
    var regraDeNegocio = erro is DomainException;
    context.Response.StatusCode = regraDeNegocio ? StatusCodes.Status400BadRequest : StatusCodes.Status500InternalServerError;
    await Results.Problem(
        title: regraDeNegocio ? erro!.Message : "Erro inesperado.",
        statusCode: context.Response.StatusCode).ExecuteAsync(context);
}));

app.MapGet("/saude", async (DocuFlowDbContext db, CancellationToken ct) =>
    await db.Database.CanConnectAsync(ct)
        ? Results.Ok(new { status = "ok" })
        : Results.StatusCode(StatusCodes.Status503ServiceUnavailable));

app.Run();

public partial class Program;
