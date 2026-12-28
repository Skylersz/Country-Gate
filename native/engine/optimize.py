from pathlib import Path
p=Path('fast')
s=Path('live.cpp').read_text()
a=s.index('    // Prepare all temporal')
b=s.index('    fwrite("CGOK"',a)
s=s[:a]+'''    // The first five real frames initialize temporal state. No dummy inference.
    cuda_check(cudaDeviceSynchronize(),"initialization");
'''+s[b:]
s=s.replace('int seed=42,total_chunks=32;', 'int seed=42,total_chunks=32;')
s=s.replace('    for (auto& nv : noise_pool) fill_normal_bf16(rng, nv);','''    // Stage only the first tensors at startup, fill the remaining noise as needed.
    int noise_ready=0;''')
s=s.replace('        process(ci++);','''        if(noise_ready<total_chunks*4){
            for(int i=0;i<4;i++)fill_normal_bf16(rng,noise_pool[noise_ready++]);
        }
        process(ci++);''')
(p/'live.cpp').write_text(s)
v=Path('locavatar/engines/nvidia/wearact/native/src/wan22_vae.cpp').read_text()
a=v.index('            if (cudnnFindConvolutionForwardAlgorithmEx(')
b=v.index('            if (!found) {',a)
c=v.index('        }\n        if (!found) {',b)
v=v[:a]+'''            // Check cuDNN's suggested plans on actual tensors before benchmarking.
            if (cudnnGetConvolutionForwardAlgorithm_v7(
                    cudnn, p->x_desc, p->w_desc, p->c_desc, p->y_desc, kMaxAlgos, &returned, perf) == CUDNN_STATUS_SUCCESS) {
                found = try_candidates(returned);
            }
            if (found) break;
            returned = 0;
            cudnnSetConvolutionMathType(p->c_desc, mtype);
'''+v[a:b]+v[c:]
(p/'vae.cpp').write_text(v)
