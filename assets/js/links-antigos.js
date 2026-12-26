/* A página das fichas era a inicial até 23/12/2026. Links já enviados (ex.: /#planos) continuam indo para o lugar certo. */
if (['#planos', '#demo', '#recursos', '#problema', '#como-funciona', '#duvidas', '#escala'].includes(location.hash)) location.replace('fichas.html' + location.hash);
