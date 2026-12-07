-- 0018_conta12_e_conta47.sql
--
-- Correções de dados pedidas em 2026-12-07.
--
-- 1) Conta 12 (Lucas, conta interna) ainda tinha o CNPJ, o CEP e o número do endereço do Jefferson
--    (cliente 87), de quando foi usada para emitir a 1ª NFS-e dele. Fica só com o CEP do Lucas.
-- 2) A NFS-e nº 1 do Jefferson (produção, autorizada em 26/11/2026, R$ 3.400) e o lançamento gerado
--    por ela estavam na conta 12. Passam para a conta dele (87): aparecem no painel dele e o robô
--    consegue consultá-la/cancelá-la por ele. Nada é apagado.
-- 3) Conta 47 ("Lucas teste oliveira") é de teste: vira conta interna (fora dos números e da guia).
--
-- Cada UPDATE confere o estado esperado; se os dados não estiverem assim, não mexe.

UPDATE bora_mei_core.usuarios
   SET cnpj = NULL, endereco_numero = NULL, cep = '52070245', updated_at = NOW()
 WHERE id = 12 AND regexp_replace(COALESCE(cnpj, ''), '[^0-9]', '', 'g') = '29226535000167';

UPDATE bora_mei_core.lancamentos l
   SET usuario_id = 87
  FROM bora_mei_core.nfse_emitidas n
 WHERE n.id = 8 AND n.usuario_id = 12 AND substring(n.chave_acesso, 10, 14) = '29226535000167'
   AND l.id = n.lancamento_id AND l.usuario_id = 12;

UPDATE bora_mei_core.nfse_emitidas
   SET usuario_id = 87
 WHERE id = 8 AND usuario_id = 12 AND substring(chave_acesso, 10, 14) = '29226535000167';

UPDATE bora_mei_core.usuarios
   SET conta_interna = TRUE, updated_at = NOW()
 WHERE id = 47 AND nome = 'Lucas teste oliveira';
