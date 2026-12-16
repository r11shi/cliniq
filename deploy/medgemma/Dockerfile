FROM ghcr.io/ggml-org/llama.cpp:server
ENV LLAMA_CACHE=/tmp/llama-cache HOME=/tmp
EXPOSE 7860
# API key comes from the Space secret LLAMA_API_KEY (read by llama-server).
ENTRYPOINT ["/app/llama-server"]
CMD ["-hf","ggml-org/medgemma-2-E4B-it-GGUF:Q4_K_M","--host","0.0.0.0","--port","7860","--alias","medgemma-2-e4b-it","-c","8192","-np","1","-t","2","--jinja","--no-webui"]
