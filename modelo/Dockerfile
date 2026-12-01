# O serviço de inferência da Fase 4.
#
# `slim` e não `alpine`: a base musl do alpine obriga a compilar as rodas
# nativas do uvicorn, e o ganho de tamanho não paga o tempo de build.
FROM python:3.12-slim

WORKDIR /app

# Dependências antes do código: alterar `main.py` não invalida a camada do pip.
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

COPY main.py .

EXPOSE 8000

# Sem porta publicada no compose — quem fala com este serviço é a API, pela
# rede interna. Ele não tem autenticação própria: a autenticação acontece um
# nível acima, em `POST /predicoes`, que exige Bearer válido antes de encaminhar.
CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8000"]
