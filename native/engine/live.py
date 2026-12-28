from pathlib import Path
src=Path('locavatar/engines/nvidia/wearact/native/src/main.cpp').read_text()
def piece(a,b):
 i=src.index(a,src.index('int main('))
 return src[i:src.index(b,i)]
out=src[:src.index('int main(')]+"""
int main(int argc, char** argv) {
    if(argc!=4)return 2;
    int width=std::stoi(argv[1]),height=width*3/4;
    if(width!=512 && width!=640)return 3;
    int seed=42,total_chunks=32;
    bool use_cuda_graph=false;
    std::string cond_path=argv[2], dit_ckpt="models/wearact-480p-fp8-e4m3.safetensors",
        vae_enc="models/wan22_vae_encoder_bf16.safetensors",vae_dec="models/lightvae_wan22_64ch_decoder.safetensors";
    size_t frame_bytes=width*height*3;
    std::vector<uint8_t> ref_rgb(frame_bytes);
    if(fread(ref_rgb.data(),1,frame_bytes,stdin)!=frame_bytes)return 4;
    """+piece("WearActDiT dit;\n    dit.load_fp8_safetensors(dit_ckpt);\n    Wan22Vae vae;","    int n_vid = 0,")+"""
    int lat_h=height/16,lat_w=width/16,block=2;
    """+piece("int low_p = 0, high_p = 0;","    auto t_load1")+piece("    // Pre-allocate reusable device buffers","    std::vector<uint8_t> out_rgb")+"""
    auto reset = [&](){
    """+piece("        vae.clear_all_caches();\n        dit.reset_kv_cache();","        const auto steps_first")+"""
    };
    """+piece("        const auto steps_first","        auto t0_all").replace("noise_pool[ci * 4","noise_pool[(ci % total_chunks) * 4")+"""
    auto process = [&](int ci){
        bool is_first=ci==0;
        int valid_n=is_first?5:8,n_pix=valid_n;
        """+piece("cudaMemcpyAsync(d_enc_pix, h_pinned_in, n_pix * frame_bytes","                std::memcpy(out_rgb.data()")+"""
        cuda_check(cudaDeviceSynchronize(),"GPU stream");
        cuda_check(cudaGetLastError(),"kernel");
    };
    // Prepare all temporal cache shapes without collecting any camera frames.
    memset(h_pinned_in,128,frame_bytes*8);
    reset();
    for(int i=0;i<5;++i)process(i);
    fwrite("CGOK",1,4,stdout);fflush(stdout);
    int ci=0;
    for(;;){
        int n=fgetc(stdin);
        if(n==EOF)return 0;
        if(n==5){ci=0;reset();}
        else if(n!=8 || ci==0)return 5;
        if(fread(h_pinned_in,1,n*frame_bytes,stdin)!=n*frame_bytes)return 6;
        process(ci++);
        if(fwrite(h_pinned_out,1,n*frame_bytes,stdout)!=n*frame_bytes)return 7;
        fflush(stdout);
    }
}
"""
Path('live.cpp').write_text(out)
