FROM python:3.11-slim

WORKDIR /app

COPY ml_pipeline/requirements-ml.txt /app/requirements-ml.txt
RUN pip install --no-cache-dir --upgrade pip && \
    pip install --no-cache-dir -r /app/requirements-ml.txt

COPY data/plantvillage_uz_diseases.json /app/data/plantvillage_uz_diseases.json
COPY ml_pipeline /app/ml_pipeline

EXPOSE 7860

CMD ["uvicorn", "ml_pipeline.fastapi_predict_server:app", "--host", "0.0.0.0", "--port", "7860"]
