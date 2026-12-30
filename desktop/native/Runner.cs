// A Windows job object ties the inference process to the lifetime of the local client.
// Closing the parent's pipe also ends the job after an unexpected Electron exit.
using System;
using System.IO;
using System.Diagnostics;
using System.Runtime.InteropServices;
using System.Reflection;
[assembly: AssemblyTitle("旁证 · 本机推理")]
[assembly: AssemblyProduct("旁证")]
[assembly: AssemblyVersion("1.1.0.0")]
static class Runner {
    [StructLayout(LayoutKind.Sequential)]
    struct Basic {
        public long PerProcessUserTimeLimit,PerJobUserTimeLimit;
        public uint LimitFlags;
        public UIntPtr MinimumWorkingSetSize,MaximumWorkingSetSize;
        public uint ActiveProcessLimit;
        public UIntPtr Affinity;
        public uint PriorityClass,SchedulingClass;
    }
    [StructLayout(LayoutKind.Sequential)]
    struct Limits {
        public Basic BasicLimitInformation;
        public ulong ReadOperationCount,WriteOperationCount,OtherOperationCount,ReadTransferCount,WriteTransferCount,OtherTransferCount;
        public UIntPtr ProcessMemoryLimit,JobMemoryLimit,PeakProcessMemoryUsed,PeakJobMemoryUsed;
    }
    [DllImport("kernel32.dll",SetLastError=true)] static extern IntPtr CreateJobObject(IntPtr attrs,string name);
    [DllImport("kernel32.dll",SetLastError=true)] static extern bool SetInformationJobObject(IntPtr job,int info,ref Limits limits,int size);
    [DllImport("kernel32.dll",SetLastError=true)] static extern bool AssignProcessToJobObject(IntPtr job,IntPtr process);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
    public static int Main(string[] args) {
        int port, threads;
        if(args.Length!=2 || !Int32.TryParse(args[0],out port) || !Int32.TryParse(args[1],out threads) ||
          port<1024 || port>65535 || threads<1 || threads>32 || String.IsNullOrEmpty(Environment.GetEnvironmentVariable("LLAMA_API_KEY"))) return 2;
        string home=AppDomain.CurrentDomain.BaseDirectory;
        string gguf=Path.GetFullPath(Path.Combine(home,@"..\models\Qwen3.5-4B-Q4_K_M.gguf"));
        if(!File.Exists(gguf)) return 3;
        IntPtr job=CreateJobObject(IntPtr.Zero,null);
        Limits limit=new Limits();
        limit.BasicLimitInformation.LimitFlags=0x2000;
        bool protectedJob=job!=IntPtr.Zero && SetInformationJobObject(job,9,ref limit,Marshal.SizeOf(typeof(Limits)));
        Process engine=null;
        try{
            string flags="--offline --host 127.0.0.1 --port "+port+" -m \""+gguf+"\" --alias local -c 4096 -ngl 0 -np 1 -t "+threads+" -tb "+threads+
                " -b 256 -ub 128 --poll 0 --fit off --no-warmup --no-webui --no-slots --reasoning off --no-chat-input-special --cache-ram 0 --no-context-shift --threads-http 3 --log-disable";
            ProcessStartInfo start=new ProcessStartInfo(Path.Combine(home,"llama-server.exe"),flags);
            start.WorkingDirectory=home;
            start.CreateNoWindow=true;
            start.UseShellExecute=false;
            start.RedirectStandardInput=true;
            engine=Process.Start(start);
            try{engine.PriorityClass=ProcessPriorityClass.BelowNormal;}catch{}
            if(protectedJob) protectedJob=AssignProcessToJobObject(job,engine.Handle);
            var timer=new System.Threading.Thread(delegate(){
                try { engine.WaitForExit(); Environment.Exit(4); }catch{}
            });
            timer.IsBackground=true;
            timer.Start();
            Console.In.ReadLine();
        }finally{
            if(engine!=null) try{if(!engine.HasExited) engine.Kill();}catch{}
            if(job!=IntPtr.Zero) CloseHandle(job);
        }
        return 0;
    }
}
