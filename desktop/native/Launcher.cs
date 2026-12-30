using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;
using System.Reflection;
[assembly:AssemblyTitle("旁证")]
[assembly:AssemblyProduct("旁证")]
[assembly:AssemblyVersion("1.1.0.0")]
static class Launcher {
    [STAThread] static void Main() {
        try{
            string home=AppDomain.CurrentDomain.BaseDirectory;
            var start=new ProcessStartInfo(Path.Combine(home,@"runtime\旁证.exe"));
            start.WorkingDirectory=home;
            start.UseShellExecute=false;
            start.EnvironmentVariables.Remove("ELECTRON_RUN_AS_NODE");
            start.EnvironmentVariables.Remove("NODE_OPTIONS");
            start.EnvironmentVariables.Remove("PZ_TEST_HOME");
            Process.Start(start);
        }catch(Exception){
            MessageBox.Show("没有启动成功。请保留旁证.exe 与 runtime、models、engine 文件夹的相对位置。","旁证",MessageBoxButtons.OK,MessageBoxIcon.Information);
        }
    }
}
